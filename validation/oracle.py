"""Compile and run Oracle.java in a disposable, offline GameTest world."""
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from zipfile import ZipFile

# Pinned official server bundle. Never copy game code or data into the repo or package.
VERSION = '26.3'
URL = 'https://piston-data.mojang.com/v1/objects/33680f5f2ac32864d6d7cf5e56a705fdb3e05f4c/server.jar'
SHA256 = 'd052f14d7a173734fba553711e5b570162e2f2a313267ee31a21b975a679be64'
HERE = Path(__file__).resolve().parent


def java_path():
    candidates = []
    if 'JAVA_HOME' in os.environ:
        candidates.append(Path(os.environ['JAVA_HOME']) / 'bin')
    if shutil.which('javac'):
        candidates.append(Path(shutil.which('javac')).parent)
    # Bundled Java on macOS, when the installed runtime includes a compiler.
    runtime = Path.home() / 'Library/Application Support/minecraft/runtime'
    candidates.extend(runtime.glob('java-runtime-*/*/*/jre.bundle/Contents/Home/bin'))
    for candidate in candidates:
        if not (candidate / 'javac').is_file():
            continue
        version = subprocess.run([candidate / 'javac', '-version'], capture_output=True, text=True)
        if version.returncode == 0 and int(version.stdout.split()[1].split('.')[0]) >= 25:
            return candidate
    raise SystemExit('Validation needs JDK 25 or newer. Set JAVA_HOME to a JDK installation.')


def libraries(temp):
    archive = os.environ.get('REDSTONE_SERVER_JAR')
    jar = Path(archive) if archive else temp / 'server.jar'
    if not archive:
        print(f'Fetching the pinned Java Edition {VERSION} server for validation', flush=True)
        with urllib.request.urlopen(URL, timeout=90) as response, jar.open('wb') as target:
            shutil.copyfileobj(response, target)
    if hashlib.sha256(jar.read_bytes()).hexdigest() != SHA256:
        raise SystemExit(f'Invalid Java Edition {VERSION} server SHA-256. Refusing to execute it.')
    with ZipFile(jar) as bundle:
        return [bundle.extract(name, temp) for name in bundle.namelist()
                if name.startswith(('META-INF/versions/', 'META-INF/libraries/')) and name.endswith('.jar')]


def main(source, result):
    java = java_path()
    with tempfile.TemporaryDirectory(prefix='redstone-gametest-') as path:
        temp = Path(path)
        cp = os.pathsep.join([path, *libraries(temp)])
        subprocess.run([java / 'javac', '-proc:none', '-cp', cp, '-d', path, HERE / 'Oracle.java'],
                       cwd=temp, check=True, timeout=90)
        run = subprocess.run([java / 'java', '-Xmx1g', '-XX:ActiveProcessorCount=4', '-cp', cp,
                              'Oracle', Path(source).resolve(), Path(result).resolve()],
                             cwd=temp, capture_output=True, text=True, timeout=240)
        if run.returncode or not Path(result).is_file():
            raise SystemExit(run.stdout + run.stderr + '\nJava Edition validation failed.')


if __name__ == '__main__':
    main(*sys.argv[1:])
