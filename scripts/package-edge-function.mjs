import {readFile,writeFile} from 'node:fs/promises';

const names=['src/server/standalone.ts','src/server/supabase-store.ts','src/server/router.ts','src/server/api.ts','src/server/store.ts','src/shared/engine.ts','src/shared/rules.ts','src/shared/types.ts'];
const files=await Promise.all(names.map(async name=>({name,content:(await readFile(name,'utf8')).replace(/from "(\.\.?\/[^"\n]+)\.js"/g,'from "$1.ts"')})));
files.push({name:'index.ts',content:await readFile('supabase/functions/bastion-game/index.ts','utf8')});
files.push({name:'deno.json',content:JSON.stringify({imports:{'@supabase/supabase-js':'npm:@supabase/supabase-js@2.120.0'}})});
const output=process.argv[2]??'/tmp/bastion-edge-deployment.json';
await writeFile(output,JSON.stringify({name:'bastion-game',entrypoint_path:'index.ts',verify_jwt:false,files}));
console.log(`Packaged ${files.length} source files for Supabase Edge Functions.`);
