// Project-only integration test. Uses the unmodified Java Edition GameTest world,
// with no client, network listener, game assets, credentials or existing saves.
import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import java.nio.file.*;
import java.util.*;
import net.minecraft.SharedConstants;
import net.minecraft.commands.arguments.blocks.BlockStateParser;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.gametest.framework.GameTestServer;
import net.minecraft.server.Bootstrap;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.packs.repository.ServerPacksSource;
import net.minecraft.world.Container;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityTypes;
import net.minecraft.world.entity.decoration.ArmorStand;
import net.minecraft.world.entity.projectile.throwableitemprojectile.ThrownEnderpearl;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.block.*;
import net.minecraft.world.level.block.entity.ComparatorBlockEntity;
import net.minecraft.world.level.block.piston.PistonMovingBlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.gameevent.GameEvent;
import net.minecraft.world.level.storage.LevelStorageSource;

class Oracle {
    record Cell(int[] at, String block, int[] stacks) {}
    record Action(int tick, String doWhat, double[] at, int[] stacks, double[] velocity) {}
    record Trial(String name, Cell[] cells, int[][] watch, Action[] inputs, int warm, int ticks) {}
    static final Gson json = new GsonBuilder().disableHtmlEscaping().create();
    static final BlockPos origin = new BlockPos(6, 160, 6);
    static final int silent = Block.UPDATE_SKIP_ALL_SIDEEFFECTS | Block.UPDATE_KNOWN_SHAPE;
    final BlockState air = Blocks.AIR.defaultBlockState();
    static final Map<String,BlockState> blocks = new HashMap<>();
    static final Map<BlockState,String> names = new HashMap<>();
    static BlockPos pos(int[] v) { return origin.offset(v[0], v[2], v[1]); }

    final ServerLevel level;
    Entity visitor;
    final List<ThrownEnderpearl> pearls = new ArrayList<>();
    Oracle(ServerLevel level) { this.level = level; }

    void loadChunk(ChunkPos c) throws Exception {
        level.setChunkForced(c.x(), c.z(), true);
        var p = c.getMiddleBlockPosition(160);
        level.getChunkAt(p);
        level.waitForEntities(c, 0);
        long end = System.nanoTime() + 30_000_000_000L;
        for (int i = 0; !level.isPositionEntityTicking(p); i++) {
            if (System.nanoTime() > end) throw new IllegalStateException("Chunk failed to load " + c);
            level.getChunkSource().pollTask();
            if (i % 100 == 0) {
                level.tick(() -> true);
                Thread.sleep(2);
            }
        }
    }

    void fill(BlockPos p, int[] stacks) {
        var box = (Container)level.getBlockEntity(p);
        box.clearContent();
        for (int i = 0; i < stacks.length; i++) {
            if (stacks[i] != 0) box.setItem(i, new ItemStack(Items.STONE, stacks[i]));
        }
        box.setChanged();
        level.updateNeighbourForOutputSignal(p, level.getBlockState(p).getBlock());
    }

    void build(Trial trial) throws Exception {
        // Structure placement is atomic. Recompute connections, require every
        // part to survive and notify real neighbours before any test inputs.
        for (var c : trial.cells) {
            var p = pos(c.at);
            if (!level.isEmptyBlock(p)) throw new IllegalStateException("Occupied " + p);
            if (!blocks.containsKey(c.block)) {
                var parsed = BlockStateParser.parseForBlock(
                    level.registryAccess().lookupOrThrow(Registries.BLOCK), c.block, false);
                blocks.put(c.block, parsed.blockState());
            }
            level.setBlock(p, blocks.get(c.block), silent);
        }
        for (var c : trial.cells) {
            var p = pos(c.at);
            var state = level.getBlockState(p);
            // A synthetic shape update on an observer's watched face is
            // itself a pulse. Only the dust needs a computed connection mask.
            if (state.is(Blocks.REDSTONE_WIRE)) state = Block.updateFromNeighbourShapes(state, level, p);
            if (state.isAir() || !state.canSurvive(level, p)) {
                throw new IllegalStateException("Unsupported " + c.block + " " + Arrays.toString(c.at));
            }
            if (state != level.getBlockState(p)) level.setBlock(p, state, silent);
            if (c.stacks != null) fill(p, c.stacks);
        }
        for (var c : trial.cells) {
            var p = pos(c.at);
            var state = level.getBlockState(p);
            state.onPlace(level, p, air, false);
            level.updateNeighborsAt(p, state.getBlock());
        }
    }

    void apply(Action input) {
        var v = input.at;
        var p = BlockPos.containing(origin.getX()+v[0], origin.getY()+v[2], origin.getZ()+v[1]);
        var s = level.getBlockState(p);
        switch (input.doWhat) {
            case "toggle" -> ((LeverBlock)s.getBlock()).pull(s, level, p, null);
            case "press" -> ((ButtonBlock)s.getBlock()).press(s, level, p, null);
            case "fill" -> fill(p, input.stacks);
            case "step" -> level.gameEvent(null, GameEvent.STEP, p);
            case "stand" -> {
                visitor = new ArmorStand(EntityTypes.ARMOR_STAND, level);
                visitor.setPos(p.getX()+.5, p.getY(), p.getZ()+.5);
                if (!level.addFreshEntity(visitor)) throw new IllegalStateException("Missing visitor");
            }
            case "leave" -> visitor.discard();
            case "pearl" -> {
                var pearl = new ThrownEnderpearl(EntityTypes.ENDER_PEARL, level);
                pearl.setPos(origin.getX()+v[0], origin.getY()+v[2], origin.getZ()+v[1]);
                var d = input.velocity;
                if (d != null) pearl.setDeltaMovement(d[0], d[2], d[1]);
                pearls.add(pearl);
                if (!level.addFreshEntity(pearl)) throw new IllegalStateException("Missing projectile");
            }
            default -> throw new IllegalArgumentException(input.doWhat);
        }
    }

    String describe(BlockPos p) {
        var state = level.getBlockState(p);
        String value = names.computeIfAbsent(state, BlockStateParser::serialize);
        if (!state.hasBlockEntity()) return value;
        var part = level.getBlockEntity(p);
        if (part instanceof PistonMovingBlockEntity piston) {
            return value + "/" + piston.getMovementDirection() + "/" + piston.getProgress(1f)
                + "/" + names.computeIfAbsent(piston.getMovedState(), BlockStateParser::serialize);
        }
        if (part instanceof ComparatorBlockEntity comp) return value + "/" + comp.getOutputSignal();
        if (part instanceof Container box) {
            int total = 0;
            var slots = new StringJoiner(",");
            for (int i = 0; i < box.getContainerSize(); i++) {
                int count = box.getItem(i).getCount();
                total += count;
                slots.add(Integer.toString(count));
            }
            return value + "/" + total + "/" + slots;
        }
        return value;
    }

    List<Object> play(Trial trial) throws Exception {
        build(trial);
        var points = Arrays.stream(trial.watch).map(Oracle::pos).toArray(BlockPos[]::new);
        var last = new String[points.length];
        var changes = new ArrayList<Object>();
        // Time 0 is the settled, untouched machine. The first input is tick 1.
        for (int tick = 1-trial.warm; tick <= trial.ticks; tick++) {
            for (var input : trial.inputs) if (input.tick == tick) apply(input);
            level.tick(() -> true);
            if (tick < 0) continue;
            for (int i = 0; i < points.length; i++) {
                String value = describe(points[i]);
                if (!value.equals(last[i])) changes.add(List.of(tick, i, value));
                last[i] = value;
            }
            for (int i = 0; i < pearls.size(); i++) {
                var pearl = pearls.get(i);
                var v = pearl.getDeltaMovement();
                changes.add(List.of(tick, -1-i, pearl.getX()-origin.getX(), pearl.getZ()-origin.getZ(),
                    pearl.getY()-origin.getY(), v.x, v.z, v.y, pearl.isAlive()));
            }
        }
        if (visitor != null) visitor.discard();
        for (var pearl : pearls) pearl.discard();
        for (var c : trial.cells) level.setBlock(pos(c.at), air, silent);
        for (var p : points) level.setBlock(p, air, silent);
        // Drain deferred ticks before another case occupies the same coordinates.
        for (int i = 0; i < 48; i++) level.tick(() -> true);
        return changes;
    }

    static void run(ServerLevel level, String[] args) throws Exception {
        var cases = json.fromJson(Files.readString(Path.of(args[0])), Trial[].class);
        var chunks = new LinkedHashSet<ChunkPos>();
        for (var trial : cases) {
            for (var cell : trial.cells) chunks.add(ChunkPos.containing(pos(cell.at)));
            for (var at : trial.watch) chunks.add(ChunkPos.containing(pos(at)));
        }
        var loader = new Oracle(level);
        for (var chunk : chunks) loader.loadChunk(chunk);
        // Stream one scenario per line, bounding memory for large builds.
        try (var out = Files.newBufferedWriter(Path.of(args[1]))) {
            for (var trial : cases) {
                try {
                    json.toJson(new Oracle(level).play(trial), out);
                    out.newLine();
                } catch (Throwable e) {
                    throw new IllegalStateException("Failed to run " + trial.name, e);
                }
            }
        }
    }

    public static void main(String[] args) throws Exception {
        SharedConstants.tryDetectVersion();
        Bootstrap.bootStrap();
        var storage = LevelStorageSource.createDefault(Path.of("worlds")).createAccess("test");
        var packs = ServerPacksSource.createPackRepository(storage);
        MinecraftServer.spin(thread -> {
            var server = GameTestServer.create(thread, storage, packs, Optional.empty(), false, 8);
            server.addTickable(() -> {
                try {
                    run(server.overworld(), args);
                    System.exit(0);
                } catch (Throwable e) {
                    e.printStackTrace();
                    System.exit(1);
                }
            });
            return server;
        });
    }
}
