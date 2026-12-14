// The chart uses complete ACT–SUB–EVT triples, so tracing an event cannot
// accidentally connect it to an unrelated activity via a shared stage.
(() => {
  const plot = $('sankey'), filter = $('flowClass'), detail = $('flowDetail');
  const groups = window.MULTIACT.overlaps;
  const levels = ['ACT','SUB','EVT'];
  const number = n => n.toLocaleString('en-US');
  const label = Object.fromEntries(Object.values(vocab).flat().map(([id,name]) =>
    [id, displayNames[id] || human(name)]));
  // Reader-facing labels only. The filters and counts retain the original class IDs.
  Object.assign(label, {
    A_8:'Finish a wood product', A_9:'Refinish a wood product',
    A_10:'Prepare a multi-component meal', A_11:'Cook a grain or noodle dish',
    A_14:'Prepare a light meal or snack', A_15:'Cook soup, stew or curry',
    A_16:'Cook a pan-fried or grilled dish', A_19:'Bake or roast a dish',
    A_27:'Organize books and workspace', S_5:'Power-sand wood',
    S_8:'Cut wood with a table saw', S_9:'Cut wood with a jigsaw',
    S_52:'Handle books and documents', E_17:'Paper or cardboard rustling',
    E_38:'Powered sanding or grinding'
  });
  const scenes = all('#flowScenes button');
  let pool, paths, columns, pinned, total;
  const sum = rows => rows.reduce((n,row) => n + row.count, 0);

  function selectScene(scene) {
    scenes.forEach(b => pressed(b, b.dataset.scene === scene));
    const rows = scene ? groups[scene] : Object.values(groups).flat();
    pool = rows.map(([a,s,e,count]) => ({ids:[a,s,e], count})).sort((a,b) => b.count-a.count);
    const options = new Set(pool.flatMap(row => row.ids));
    filter.replaceChildren(new Option('All classes',''));
    for (const level of levels) {
      const group = document.createElement('optgroup');
      group.label = names[level];
      for (const [id] of vocab[level]) {
        if (options.has(id)) group.append(new Option(label[id]+' · '+id, id));
      }
      filter.append(group);
    }
    render();
  }

  function render() {
    const rows = filter.value ? pool.filter(row => row.ids.includes(filter.value)) : pool;
    paths = rows.slice(0,15);
    total = sum(paths);
    const ranked = rows.length > 15 ? 'Top 15 of '+number(rows.length) : number(rows.length);
    $('flowSummary').textContent = ranked + (rows.length === 1 ? ' path' : ' paths') +
      ' · '+number(total)+(rows.length > 15 ? ' of '+number(sum(rows)) : '')+
      (total===1?' overlap shown':' overlaps shown');
    pinned = null;
    columns = levels.map((level,i) => {
      const ids = [...new Set(paths.map(row => row.ids[i]))];
      return ids.map(id => {
        const links = paths.filter(row => row.ids[i] === id);
        const node = {id, links, count:sum(links)};
        links.forEach(row => (row.nodes ||= [])[i] = node);
        return node;
      });
    });

    // Order adjacent columns by their neighbours' weighted positions to reduce crossings.
    function align(i,j) {
      columns[j].forEach((node,k) => node.rank = k);
      const centre = node => node.links.reduce((n,row) => n+row.nodes[j].rank*row.count,0)/node.count;
      columns[i].sort((a,b) => centre(a)-centre(b));
    }
    for (let i=0; i<3; i++) {
      align(1,0); align(2,1); align(1,2); align(0,1);
    }

    plot.innerHTML = `<svg role="group" aria-label="Paths by overlap count" width="100%" height="100%">
      <defs>
        <linearGradient id="toSub"><stop stop-color="#4267fc"/><stop offset="1" stop-color="#16b6ab"/></linearGradient>
        <linearGradient id="toEvent"><stop stop-color="#16b6ab"/><stop offset="1" stop-color="#f29a3c"/></linearGradient>
      </defs>${paths.map((row,i) =>
        `<g data-path="${i}" role="button" tabindex="0" aria-label="${esc(description(row))}">
           <path fill="url(#toSub)"/><path fill="url(#toEvent)"/>
         </g>`).join('')}</svg>`;
    columns.forEach((nodes,i) => nodes.forEach((node,k) => {
      node.rank = k;
      const button = document.createElement('button');
      button.className = 'flowNode '+levels[i];
      button.textContent = label[node.id];
      button.dataset.node = node.id;
      button.setAttribute('aria-label', names[levels[i]]+', '+label[node.id]+', '+
        number(node.count)+(node.count===1?' overlap shown':' overlaps shown'));
      node.button = button;
      plot.append(button);
    }));
    paths.forEach((row,i) => {
      row.el = plot.querySelector('[data-path="'+i+'"]');
      row.y = [];
    });
    layout();
    highlight(null);
  }

  function layout() {
    const w = plot.clientWidth;
    const edge = plot.querySelector('.ACT').offsetWidth;
    const mid = plot.querySelector('.SUB').offsetWidth;
    const gap = w < 600 ? 10 : 14;
    const scale = Math.min(265, 97+21*Math.max(...columns.map(c => c.length))) / total;
    const heights = columns.map(nodes => {
      for (const n of nodes) {
        n.h = n.count*scale;
        n.space = Math.max(n.h, n.button.offsetHeight);
      }
      return nodes.reduce((h,n) => h+n.space,0) + (nodes.length-1)*gap;
    });
    const height = Math.ceil(Math.max(295,...heights));
    plot.style.height = height+'px';
    columns.forEach((nodes,i) => {
      let y = nodes.length === 1 ? (height-heights[i])/2 : 0;
      const spacing = gap+(height-heights[i])/Math.max(1,nodes.length-1);
      for (const n of nodes) {
        const centre = y+n.space/2;
        n.button.style.top = centre+'px';
        n.button.style.setProperty('--size',n.h+'px');
        // Stack the two sides of each SUB independently. Bands that share
        // an endpoint stay together even when the opposite column branches.
        function stack(slot,j,k) {
          n.links.sort((a,b) => a.nodes[j].rank-b.nodes[j].rank || a.nodes[k].rank-b.nodes[k].rank);
          let start = centre-n.h/2;
          for (const row of n.links) {
            row.y[slot] = start;
            start += row.count*scale;
          }
        }
        if (i===0) stack(0,1,2);
        if (i===1) { stack(1,0,2); stack(2,2,0) }
        if (i===2) stack(3,1,0);
        y += n.space+spacing;
      }
    });
    function ribbon(x,y,X,Y,h) {
      const d = .47*(X-x);
      return `M${x},${y} C${x+d},${y} ${X-d},${Y} ${X},${Y} v${h} C${X-d},${Y+h} ${x+d},${y+h} ${x},${y+h} Z`;
    }
    for (const row of paths) {
      const [a,inlet,outlet,e] = row.y, h = row.count*scale;
      const [left,right] = row.el.children;
      left.setAttribute('d',ribbon(edge-1,a,(w-mid)/2+1,inlet,h));
      right.setAttribute('d',ribbon((w+mid)/2-1,outlet,w-edge+1,e,h));
    }
  }

  function description(row) {
    return row.ids.map(id => label[id]).join(' → ')+' · '+number(row.count)+(row.count===1?' overlap':' overlaps');
  }

  function highlight(target) {
    const node = target?.dataset.node;
    const path = target?.dataset.path;
    const links = node ? paths.filter(row => row.ids.includes(node)) : path != null ? [paths[path]] : paths;
    const active = new Set(links.flatMap(row => row.ids));
    for (const row of paths) {
      row.el.classList.toggle('muted', !links.includes(row));
      pressed(row.el, row.el===pinned);
    }
    for (const n of columns.flat()) {
      n.button.classList.toggle('muted',!active.has(n.id));
      pressed(n.button, n.button===pinned);
    }
    plot.classList.toggle('tracing',!!target);
    detail.textContent = !target ? 'Hover or select a class or band to trace its connections.' :
      links.length===1 ? description(links[0]) :
      label[node]+' · '+links.length+' paths · '+number(sum(links))+' overlaps shown';
  }

  const item = e => e.target.closest('[data-path],[data-node]');
  plot.onpointerover = e => { if (!pinned && e.pointerType!=='touch') highlight(item(e)) };
  plot.onpointerleave = () => highlight(pinned);
  plot.onfocusin = e => { if (!pinned) highlight(item(e)) };
  plot.onfocusout = () => highlight(pinned);
  plot.onclick = e => {
    const next = item(e);
    pinned = next===pinned ? null : next;
    highlight(pinned);
  };
  plot.onkeydown = e => {
    if (e.key==='Escape') { pinned=null; highlight(null) }
    if ((e.key==='Enter' || e.key===' ') && item(e)?.hasAttribute('data-path')) {
      e.preventDefault();
      plot.onclick(e);
    }
  };
  scenes.forEach(b => b.onclick = () => selectScene(b.dataset.scene));
  filter.onchange = render;
  selectScene('');
  new ResizeObserver(layout).observe($('flowHeads'));
  document.fonts.ready.then(layout);
})();
