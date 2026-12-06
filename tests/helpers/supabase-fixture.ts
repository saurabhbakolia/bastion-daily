import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import type { SupabaseClient } from "@supabase/supabase-js";

// PostgreSQL-backed test double for Supabase's HTTP client. SQL migrations and
// RPCs execute in real PostgreSQL; only Auth/network transport are simulated.
export async function createSupabaseFixture() {
  const db = new PGlite();
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
  await db.exec(await readFile("supabase/migrations/202612060001_standalone.sql", "utf8"));
  const users = new Map<string, {id:string; email:string}>();
  const client = {
    auth: { async getUser(token: string) { return {data:{user:users.get(token) ?? null},error:users.has(token) ? null : new Error("Invalid token")}; } },
    from(table: string) {
      if (!["bastion_state","bastion_reports"].includes(table)) throw new Error("Unexpected table");
      const filters: {column:string; values:unknown[]}[] = [];
      let inserted: Record<string, unknown> | undefined;
      const execute = async () => {
        try {
          if (inserted) {
            const result = await db.query("insert into public.bastion_reports (reporter_id,category,message) values ($1,$2,$3) returning *",[inserted.reporter_id,inserted.category,inserted.message]);
            return {data:result.rows,error:null};
          }
          const parameters: unknown[] = [];
          const conditions = filters.map(filter => {
            if (!["key","reporter_id"].includes(filter.column)) throw new Error("Unexpected filter");
            return `${filter.column} in (${filter.values.map(value => {parameters.push(value);return `$${parameters.length}`;}).join(",")})`;
          });
          const result = await db.query(`select * from public.${table}${conditions.length ? ` where ${conditions.join(" and ")}` : ""}`,parameters);
          return {data:result.rows,error:null};
        } catch (error) { return {data:null,error}; }
      };
      const builder = {
        select() {return builder;},
        eq(column:string,value:unknown) {filters.push({column,values:[value]});return builder;},
        in(column:string,values:unknown[]) {filters.push({column,values});return builder;},
        insert(value:Record<string,unknown>) {inserted=value;return builder;},
        async maybeSingle() {const result=await execute();return {...result,data:result.data?.[0] ?? null};},
        async single() {return builder.maybeSingle();},
        then(resolve: (result:unknown)=>unknown,reject:(error:unknown)=>unknown) {return execute().then(resolve,reject);}
      };
      return builder;
    },
    async rpc(name:string,args?:Record<string,unknown>) {
      try {
        if(name==="bastion_commit") {
          const result=await db.query<{result:boolean}>("select public.bastion_commit($1::jsonb,$2::jsonb) as result",[JSON.stringify(args?.p_expected),JSON.stringify(args?.p_writes)]);
          return {data:result.rows[0].result,error:null};
        }
        if(name==="bastion_prune") {await db.query("select public.bastion_prune()");return {data:null,error:null};}
        throw new Error("Unexpected RPC");
      } catch(error) {return {data:null,error};}
    }
  } as unknown as SupabaseClient;
  return {db,client,users};
}
