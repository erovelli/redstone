// Documentation and previews share one example per public element.
const components = [
  {
    id:'nav', name:'Navbar', circuit:'pearl-launcher', mechanism:'Ender pearl launcher',
    summary:'Launch a pearl to follow a link. Each destination has its own stasis chamber.',
    terms:'navigation menu links navbar',
    html:`<redstone-nav label="Main">
  <a href="#home">Home</a>
  <a href="#projects">Projects</a>
  <a href="#about">About</a>
  <a href="#contact">Contact</a>
</redstone-nav>`,
    options:[
      ['label','Names the navigation landmark. Keep link text short to fit the plaques.'],
      ['current','Use the literal href of a link to mark it active. Otherwise the full browser URL determines the active link.'],
      ['muted','Silence the three note blocks.'],
      ['redstone-navigate','Fires on landing. Call preventDefault() to handle the route yourself. The event detail includes href, link and index.'],
      ['cancel()','Stop playback and reset the wall without navigating.']
    ],
    note:'This preview keeps you on the page and highlights the destination. In your app, replace the hrefs with your own links. Reduced motion resolves the flight immediately.',
    js:`const nav = document.querySelector('redstone-nav');
nav.addEventListener('redstone-navigate', event => {
  console.log(event.detail.href);
});`
  },
  {
    id:'switch', name:'Switch', circuit:'lever-lamp', mechanism:'Lever and lamp',
    summary:'Flip a lever to turn a setting on or off.',
    terms:'toggle lights boolean',
    html:'<redstone-switch label="Lights" checked></redstone-switch>',
    options:[
      ['label','Accessible name for the switch.'],
      ['checked','Boolean attribute and property. Set it to power the lamp.'],
      ['disabled','Prevent user input.'],
      ['change','Fires on user activation after the circuit settles. Assigning checked in code is silent.']
    ],
    js:`const lights = document.querySelector('redstone-switch');
lights.addEventListener('change', () => {
  document.documentElement.style.colorScheme =
    lights.checked ? 'light' : 'dark';
});`
  },
  {
    id:'progress', name:'Progress', circuit:'comparator-reader', mechanism:'Barrel and comparator',
    summary:'Show progress as a line of powered redstone dust.',
    terms:'bar loading meter value signal',
    html:'<redstone-progress label="Upload" value="60" max="100"></redstone-progress>',
    options:[
      ['label','Accessible name for the progress bar.'],
      ['value','Current amount, clamped between zero and max.'],
      ['max','Positive maximum value. Defaults to 100.'],
      ['signal','Read the recorded comparator output from 0 to 15.']
    ],
    note:'The slider here changes the value for testing. The bar exposes the precise value to assistive technology while the dust shows the nearest signal level.',
    js:`const upload = document.querySelector('redstone-progress');
upload.value = 80;`
  },
  {
    id:'panel', name:'Panel', circuit:'hidden-plaque', mechanism:'Flush piston door',
    summary:'Reveal hidden content behind a retracting wall.',
    terms:'accordion disclosure collapse collapsible details expand',
    html:`<redstone-panel label="What’s behind the wall?">
  <p>Slime and honey lift the top row and lower the bottom one.</p>
</redstone-panel>`,
    options:[
      ['label','Text on the button that controls the panel.'],
      ['open','Boolean attribute and property. Changes during motion wait until the current cycle finishes.'],
      ['toggle','Fires when the requested state has settled.']
    ],
    js:`const panel = document.querySelector('redstone-panel');
panel.addEventListener('toggle', () => {
  console.log(panel.open);
});`
  },
  {
    id:'carousel', name:'Carousel', circuit:'shuttle', mechanism:'Flying machine',
    summary:'Move between slides with a two-way slime shuttle.',
    terms:'gallery slideshow slider',
    html:`<redstone-carousel label="Materials">
  <article>Slime blocks</article>
  <article>Sticky pistons</article>
  <article>Observers</article>
</redstone-carousel>`,
    options:[
      ['label','Accessible name for the carousel. Each child element is one slide.'],
      ['next(), previous()','Start one trip. Inputs are ignored while the shuttle is moving.'],
      ['index','Read the selected slide, starting at zero.'],
      ['change','Fires when the shuttle docks and the new slide becomes active.']
    ],
    js:`const gallery = document.querySelector('redstone-carousel');
gallery.addEventListener('change', () => {
  console.log(gallery.index);
});`
  }
];
const setupTag = '<script defer src="./redstone-ui.js"></'+'script>';
const escapeHTML = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const copyButton = label => `<button class="copy" type="button" aria-label="Copy ${label}"><svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="5" y="5" width="9" height="9" rx="1"/><path d="M3 11H2V2h9v1"/></svg><span aria-live="polite">Copy</span></button>`;
const snippet = (code,label='HTML') => `<div class="snippet"><div>${label}${copyButton(label)}</div><pre><code>${escapeHTML(code)}</code></pre></div>`;

main.addEventListener('click',async event=>{
  const button = event.target.closest('.copy');
  if (!button) return;
  const code = button.closest('.snippet').querySelector('code');
  const status = button.querySelector('span');
  try {
    await navigator.clipboard.writeText(code.textContent);
    status.textContent = 'Copied';
  } catch {
    const selection = getSelection();
    selection.selectAllChildren(code);
    status.textContent = 'Selected';
  }
  clearTimeout(button.timer);
  button.timer = setTimeout(()=>status.textContent='Copy',2000);
});

function example(c, full=false){
  const controls = {
    switch:'<output></output>',
    progress:'<div class="adjust"><input aria-label="Preview progress" type="range" value="60"><output>60%</output></div>',
    panel:full?'':'<label><input type="checkbox" data-cut> Cutaway</label>',
  };
  const inspect=full?`<div class="inspect adjust" role="group" aria-label="Inspect the mechanism">
    <label><input type="checkbox" data-cut> Cutaway</label>
    <label><input type="checkbox" data-manual> Manual ticks</label>
    <button type="button" data-step disabled>Step +1t</button>
  </div>`:'';
  return `<div class="preview preview-${c.id}"><div>${c.html}${controls[c.id] || ''}</div></div>${inspect}`;
}
function wireExamples(){
  // Mirror only public attributes. Controls for trying a demo stay on the docs page.
  function syncCode(element){
    const code = $('.live .snippet code',main);
    if (code) code.textContent = element.outerHTML.replace(' paused=""','').replaceAll('=""','');
  }
  const nav = $('redstone-nav',main);
  if (nav){
    nav.setAttribute('current','#home');
    nav.addEventListener('redstone-navigate',event=>{
      event.preventDefault();
      nav.setAttribute('current', event.detail.href);
    });
  }
  const power = $('.preview-switch redstone-switch',main);
  if (power){
    const show = () => $('.preview-switch output',main).textContent = power.checked ? 'On' : 'Off';
    power.onchange = () => { show(); syncCode(power); };
    show();
  }
  const slider = $('.preview-progress input[type=range]',main);
  if (slider) slider.oninput = () => {
    const bar = $('redstone-progress',main);
    bar.value = slider.value;
    syncCode(bar);
    $('.preview-progress output',main).textContent = slider.value+'%';
  };
  const cut=$('[data-cut]',main);
  if (cut){
    const element=$('.live .preview>div>:first-child',main)||$('redstone-panel',main);
    cut.onchange=()=>{ element.cutaway=cut.checked; syncCode(element); };
    element.addEventListener('toggle',()=>syncCode(element));
    const manual=$('[data-manual]',main), step=$('[data-step]',main);
    if (manual){
      manual.onchange=()=>{ element.paused=manual.checked; step.disabled=!manual.checked; };
      step.onclick=()=>element.step();
    }
  }
}
function pageHome(){
  setActive('home');
  document.title = 'Components · Redstone';
  main.innerHTML = `<h1>Components</h1>
    <p class="intro">Try a live Web Component. Open its docs for copyable HTML and API details. <a href="#/start">Get started →</a></p>
    <div class="gallery">${components.map(c=>`<section class="sample sample-${c.id}">
      <div class="sample-head"><h2><a href="#/components/${c.id}">${c.name}</a></h2>
        <a class="docs-link" href="#/components/${c.id}" aria-label="${c.name} documentation">View docs →</a></div>
      ${example(c)}
    </section>`).join('')}</div>`;
  wireExamples();
}

function pageGuide(c){
  setActive('ui-'+c.id);
  document.title = c.name+' · Redstone';
  const options = c.options.slice();
  options.push(['cutaway','Show the wiring or signal readout for this mechanism.'],
    ['paused, step()','Pause, use the control, then call step() to advance one redstone tick.'],
    ['busy, ticks','Read whether a transition is pending and how many ticks it has run.']);
  const next = components[(components.indexOf(c)+1)%components.length];
  main.innerHTML = `<nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Components</a> / ${c.name}</nav>
    <h1>${c.name}</h1><p class="intro">${c.summary}</p>
    <div class="live">${example(c,true)}${snippet(c.html)}</div>
    ${c.note?`<p>${c.note}</p>`:''}
    <p class="small muted">This preview plays the same animation your site imports. The project checks its source circuit against ${reference.edition}. <a href="#/tests">See the validation scope</a></p>
    <p>Import <code>@erovelli/redstone/ui</code> once in your app. <a href="#/start">Setup instructions →</a></p>
    <section><h2>API reference</h2><dl class="api">${options.map(([key,info])=>`<div><dt><code>${key}</code></dt><dd>${info}</dd></div>`).join('')}</dl></section>
    <section><h2>JavaScript</h2><p>Run after the component script loads.</p>${snippet(c.js,'JavaScript')}</section>
    <div class="pager"><a href="#/c/${c.circuit}">Inspect circuit · ${c.mechanism}</a><a href="#/components/${next.id}">Next · ${next.name} →</a></div>`;
  wireExamples();
}

function pageStart(){
  setActive('start');
  document.title = 'Getting started · Redstone';
  main.innerHTML = `<h1>Getting started</h1>
    <p class="intro">One minified script registers all five custom elements. It includes verified animations, pixel art, styles and sound cues. Your site runs no redstone simulation and needs no extra asset requests.</p>
    <section><h2>Install from npm</h2>
    ${snippet('npm install @erovelli/redstone','Terminal')}
    <p>Import once in your browser entry point. In Astro, use a plain script in your shared layout, outside the frontmatter.</p>
    ${snippet("import '@erovelli/redstone/ui';",'JavaScript')}</section>
    <section><h2>Use plain HTML</h2><p>Save <a href="redstone-ui.js" download>redstone-ui.js</a> beside your HTML file. If you serve scripts from a different folder, update the path below.</p>
    ${snippet(setupTag,'Script tag')}</section>
    <section><h2>Add a component</h2><p>Try this complete page or pick another example from the <a href="#/">component gallery</a>.</p>
    ${snippet(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Redstone demo</title>
  ${setupTag}
</head>
<body>
  <redstone-switch label="Lights" checked></redstone-switch>
</body>
</html>`,'Complete HTML')}</section>
    <section><h2>Connect your app</h2><p>Listen for events on the element. Run this after the switch is defined.</p>
    ${snippet(components.find(c=>c.id==='switch').js,'JavaScript')}</section>
    <section><h2>Styling</h2><p>The elements use Shadow DOM. Set custom properties on the host to change the focus accent, plaque lettering or terrain screen font.</p>
    ${snippet('redstone-nav {\n  --redstone-accent: gold;\n  --redstone-label-font: system-ui;\n  --redstone-display: monospace;\n}','CSS')}</section>`;
}
