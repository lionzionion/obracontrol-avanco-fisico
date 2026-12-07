const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const code = fs.readFileSync(path.join(__dirname,'..','rdo-module.js'),'utf8');
const html = fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const sw = fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8');
assert.match(html,/if\(changed\)\{await reload\(\);if\(location\.hash==='#rdo'\)navigate\('rdo'\)\}/);
assert.match(html,/history\.replaceState\(null,'',location\.pathname\+location\.search\+'#rdo'\)/);
assert.match(sw,/rl-engenharia-obra-shell-v8/);

function fixture(status='submitted',role='admin'){
  const root={innerHTML:'',contains:()=>false};
  let openedPhotos=0;
  const input={click:()=>{openedPhotos++}};
  const document={
    getElementById:id=>id==='rdoApp'?root:id==='rdoNewPhotos'?input:id==='rdoDate'?{value:'2026-12-07'}:null,
    querySelectorAll:()=>[],activeElement:null,body:{}
  };
  const window={};
  let count=0;
  vm.runInNewContext(code,{window,document,Date,structuredClone,
    crypto:{randomUUID:()=>'uuid-'+(++count)},confirm:()=>true,
    setTimeout,clearTimeout,console},{filename:'rdo-module.js'});
  const rdo=window.ObraRDO;
  const report={
    id:'rdo-7',work_date:'2026-12-07',rdo_no:7,status,updated_at:'2026-12-07T18:43:27Z',
    activities:[],photo_manifest:[],source_entry_ids:[],approval_history:[],
    engineer_name:'Engenheiro responsável',occurrences:'Ocorrências registradas'
  };
  rdo.bridge={
    state:{role,user:{id:'user-1'},entries:[],photos:[]},
    cloud:{},
    getItem:()=>null,
    goal:()=>({unit:'m³'})
  };
  rdo.rows=[report];
  rdo.date='2026-12-07';
  rdo.latestSnapshot=async()=>({
    snapshot:{activities:[],photo_manifest:[],source_entry_ids:[],
      source_generated_at:'2026-12-07T18:44:00Z'},entries:[],photos:[]
  });
  rdo.loadLinkedPhotoPreviews=async()=>{};
  let saveCalls=0;
  rdo.saveDraft=async()=>{saveCalls++;return true};
  return {rdo,root,report,photoClicks:()=>openedPhotos,saves:()=>saveCalls};
}

async function run(){
  // Reproduz a primeira renderização após F5: draft e current ainda nulos.
  const a=fixture();
  assert.equal(a.rdo.draft,null);
  a.rdo.render(true);
  assert.equal(a.rdo.current?.rdo_no,7,'RDO atual é recuperado');
  assert.equal(a.rdo.current?.status,'submitted','Status enviado é respeitado');
  assert.match(a.root.innerHTML,/Aguardando aprovação/);
  assert.match(a.root.innerHTML,/Inserir \/ abrir RDO/);
  assert.match(a.root.innerHTML,/Inserir atividade/);
  assert.match(a.root.innerHTML,/Inserir fotos/);
  assert.match(a.root.innerHTML,/Salvar RDO/);
  assert.match(a.root.innerHTML,/RDO enviado para análise/);
  await a.rdo.action('add-activity','');
  assert.equal(a.rdo.draft.activities.length,1,'Inserção funciona mesmo em RDO enviado');
  await a.rdo.action('choose-photos','');
  assert.equal(a.photoClicks(),1,'Atalho abre arquivo das fotos');
  await a.rdo.action('save','');
  assert.equal(a.saves(),1,'Botão de salvar executa ação');
  a.rdo.render(true);
  assert.match(a.root.innerHTML,/Inserir atividade/,'Botões continuam após nova renderização');

  const b=fixture('approved');
  b.rdo.render(true);
  assert.match(b.root.innerHTML,/Inserir atividade/,'RDO aprovado também permanece editável');
  assert.match(b.root.innerHTML,/Salvar RDO/);

  const c=fixture('draft');
  c.rdo.render(true);
  assert.match(c.root.innerHTML,/Enviar para aprovação/);
  assert.match(c.root.innerHTML,/Inserir atividade/);

  const d=fixture('submitted','colaborador');
  d.rdo.render(true);
  assert.doesNotMatch(d.root.innerHTML,/data-rdo-action="add-activity"/,'Colaborador não pode alterar RDO');
  assert.match(d.root.innerHTML,/exige perfil de administrador/);

  console.log('OK: RDO nº 00007, refresh, botão de inserir, fotos, salvar, status e permissões.');
}
run().catch(error=>{console.error(error);process.exitCode=1});
