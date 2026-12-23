// Record the exact deterministic source archives reviewed, including external
// pins. No dependency installation, contributor runner or provider call.
import {mkdtemp, readFile, rm, stat, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {readCatalog, materialize, readSkills} from './catalog.mjs';
import {archivePlugin} from './archive.mjs';

if(process.argv.length!==4||process.argv[2]!=='--report')throw Error('Usage: node scripts/review-inventory.mjs --report FILE');
const root=resolve(import.meta.dirname,'..'),work=await mkdtemp(join(tmpdir(),'forge-review-inventory-'));
const catalog=await readCatalog(root),plugins=[];
try{
  for(const entry of catalog.plugins){
    const folder=await materialize(entry,root,work);
    const manifest=JSON.parse(await readFile(join(folder,'soot-plugin.json')));
    const archive=join(work,`${entry.id}.tar.gz`);await archivePlugin(folder,archive,entry.id);
    const skills=await readSkills(folder);let skillBytes=0;for(const skill of skills)skillBytes+=(await stat(join(folder,skill.file))).size;
    const tools=manifest.tools??[],writeTools=tools.filter(tool=>tool.run?.mode&&tool.run.mode!=='read').length;
    const blob=await readFile(archive);
    plugins.push({id:entry.id,source:entry.source,archive_sha256:createHash('sha256').update(blob).digest('hex'),archive_bytes:blob.length,skills:skills.length,skill_bytes:skillBytes,tools:tools.length,write_tools:writeTools,needs:Object.keys(manifest.needs?.credentials??{})});
  }
  await writeFile(resolve(process.argv[3]),JSON.stringify({scope:'Deterministic materialized source archives; excludes fixtures/bin/data/dependency caches exactly as release packaging does',plugins},null,2)+'\n');
  console.log(`Recorded ${plugins.length} validated source archives`);
}finally{await rm(work,{recursive:true,force:true});}
