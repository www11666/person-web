# 整站数据备份与隔离恢复

以下命令从仓库根目录执行，需要 Python 3.9+。Docker 流程使用本仓库的 Compose 配置和 PostgreSQL 16。备份放在项目外的新目录，并复制一份到另一台机器或私有存储。备份含账户数据和用户上传文件，应限制读取权限。另存对应的代码版本、部署配置和密钥，以便重建相同版本的应用。外部链接与 Giscus 讨论由外部服务持有。

## SQLite 开发站

停止开发服务器及其他写入进程，让数据库记录和两棵文件树处于同一时点。默认数据库是 `prisma/dev.db`，自定义数据库用 `--database` 指定实际路径。备份脚本使用 SQLite backup API，包含已提交的 WAL 内容。

```sh
python scripts/site-backup.py sqlite ../site-backups/local-01
python scripts/site-backup.py verify ../site-backups/local-01
python scripts/site-backup.py rehearse ../site-backups/local-01
python scripts/site-backup.py restore ../site-backups/local-01 ../site-restore/local-01
```

恢复目标必须是新目录，其中的 `prisma/dev.db`、`public/uploads`、`storage/uploads` 可用于相同代码版本的独立工作副本。以恢复目录作为工作副本的数据根，令 `DATABASE_URL=file:./dev.db`，使用独立端口启动应用。先检查照片、文章封面、音乐以及壁纸页，再决定是否切换服务。恢复命令会重新校验所有文件的 SHA-256 和 SQLite 完整性。

## Docker 备份（含旧容器升级）

**第一次部署壁纸卷前，先从旧 app 容器备份。** 网页壁纸可能只存在于旧容器的可写层。确保使用现网相同的 Compose 项目名和文件，在重建、移除或替换 app 容器前执行以下命令。第一条命令让从未产生上传的旧部署也有可备份的空目录。

```sh
docker compose exec -T app mkdir -p /app/public/uploads /app/storage/uploads
docker compose stop app
python scripts/site-backup.py compose ../site-backups/docker-01
python scripts/site-backup.py verify ../site-backups/docker-01
```

暂停所有其他写入数据库或上传目录的进程，保持 db 运行。脚本按当前项目找到已停止的 app 容器，从容器复制两棵上传目录，并用 `pg_dump -Fc` 导出整个 blog 数据库。任何一步报错时保留原容器，修正后改用新的备份目录重试。常规备份完成后，运行 `docker compose start app` 恢复服务。

**旧版首次升级**时，在维护窗口中保持应用停止。核验备份并完成下节演练后，在原项目中创建新版 app 容器，先将备份中的网页壁纸写入新挂载的卷，再启动。以下示例使用 PowerShell；每一步成功后再执行下一步。

```powershell
docker compose up --no-start --build --no-deps --force-recreate app
$appId = docker compose ps -aq app
docker cp "../site-backups/docker-01/storage/uploads/." "${appId}:/app/storage/uploads"
docker compose start app
```

PostgreSQL 和公开上传沿用原项目的 `postgres_data`、`uploads` 卷。首次升级后，在管理页打开一张旧网页壁纸，检查入口 HTML、图片和脚本均能加载。

## Docker 隔离恢复演练

```sh
python scripts/rehearse-compose.py ../site-backups/docker-01
```

脚本校验备份，并打印随机生成的独立 Compose 项目名。它在新的 PostgreSQL 卷内执行事务式 `pg_restore`，构建并创建停止状态的 app，把两棵目录恢复到该项目的新卷，然后重新读出两卷逐文件核对 SHA-256，最后查询 Wallpaper 表。默认 app 启动会执行 db push 与 seed，因此演练在验证导入结果时保持 app 停止。演练不占用线上站点端口。

需要浏览器验收时，在 PowerShell 中把下面的项目名替换为脚本实际输出，并使用独立回环端口启动仅用于验收的应用：

```powershell
$drill = 'blog-restore-替换为实际后缀'
docker compose -f docker-compose.yml -p $drill run --rm --no-deps -p 127.0.0.1:3101:3000 -e NEXTAUTH_URL=http://localhost:3101 app sh -c 'pnpm db:push:prod && pnpm start'
```

访问 http://localhost:3101 ，逐项核对数据库内容、公开上传和网页壁纸。退出前台进程后可保留恢复项目继续检查。演练结束并确认项目名正确后，用下列命令释放**该演练项目**及其数据卷：

```powershell
docker compose -f docker-compose.yml -p $drill down -v
```


## 后台维护记录

从项目根目录执行命令后，后台「备份与维护」会显示最近成功备份、恢复演练及失败记录。自定义工作目录时加 `--status-root 项目根目录`。恢复演练会复制到独立临时目录，逐文件校验 SHA-256，并查询恢复数据库的完整性、外键和所有表的记录数，结束后清理临时副本。

后台列表中的照片和歌曲支持批量上传、进度、失败重试。同一文件再次上传会复用内容校验一致的文件；重试新建请求使用相同的操作编号，避免响应丢失后重复创建内容。已上传而尚未保存的文件地址会留在当前任务中。批量任务保存在当前页面内，完成前请保持页面打开。

服务器本地备份与原站处于同一磁盘，请再复制到私有外部存储。备份包含账号数据，应限制读取权限。此页面显示命令执行记录，执行周期由你的部署环境安排。
