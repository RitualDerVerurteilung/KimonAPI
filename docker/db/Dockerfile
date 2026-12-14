FROM postgres:16-alpine

# Скрипты из этой папки выполняются при первом запуске на пустом томе данных
COPY SQL_schema.sql /docker-entrypoint-initdb.d/01-schema.sql
COPY test_data.sql  /docker-entrypoint-initdb.d/02-test-data.sql
