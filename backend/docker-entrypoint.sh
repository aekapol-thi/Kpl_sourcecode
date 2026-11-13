#!/bin/sh
set -e

echo "รอฐานข้อมูลพร้อมใช้งาน..."
ATTEMPTS=0
until node -e "
const {Client}=require('pg');
const c=new Client({host:process.env.PGHOST,port:process.env.PGPORT,user:process.env.PGUSER,password:process.env.PGPASSWORD,database:process.env.PGDATABASE});
c.connect().then(()=>c.end()).then(()=>process.exit(0)).catch(()=>process.exit(1));
" 2>/dev/null; do
  ATTEMPTS=$((ATTEMPTS + 1))
  if [ "$ATTEMPTS" -ge 30 ]; then
    echo "เชื่อมต่อฐานข้อมูลไม่ได้หลังจากพยายาม 30 ครั้ง — ยกเลิก" >&2
    exit 1
  fi
  sleep 2
done

echo "รัน migrations..."
./node_modules/.bin/knex --knexfile dist/knexfile.js migrate:latest

# ใส่ข้อมูลตัวอย่างเฉพาะเมื่อสั่งชัดเจน — กันข้อมูลจริงถูกลบ
if [ "${RUN_SEED}" = "true" ]; then
  echo "รัน seed..."
  ./node_modules/.bin/knex --knexfile dist/knexfile.js seed:run
fi

exec "$@"
