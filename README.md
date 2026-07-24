# Alpha Matrix

3D-визуализация крипторынка (React + Three.js + CoinGecko) с лентой новостей и индексом
страха/жадности. Архитектура и известные ограничения подробно описаны в
[`ARCHITECTURE.md`](./ARCHITECTURE.md).

## Разработка

```bash
npm install
npm run dev       # http://localhost:5173, /api проксируется на CoinGecko через Vite
```

## Сборка

```bash
npm run build      # статические файлы в dist/
npm run preview    # локальная проверка собранного dist/
```

## Деплой на VPS с Nginx

Приложение — чистая статика после сборки, но фронтенд ходит на **относительный** `/api/*`
(см. `ARCHITECTURE.md` → «`/api` — это dev-прокси»). На проде эту роль обязан взять на
себя веб-сервер, иначе котировки не загрузятся.

1. **Собрать и выложить статику**
   ```bash
   npm ci
   npm run build
   sudo mkdir -p /var/www/alpha-matrix
   sudo cp -r dist /var/www/alpha-matrix/
   sudo cp public/news.json /var/www/alpha-matrix/dist/news.json   # стартовый снапшот
   ```

2. **Настроить Nginx**
   ```bash
   sudo cp deploy/nginx.conf.template /etc/nginx/sites-available/alpha-matrix
   sudo sed -i 's/YOUR_DOMAIN/example.com/g' /etc/nginx/sites-available/alpha-matrix
   sudo ln -s /etc/nginx/sites-available/alpha-matrix /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   ```
   Конфиг уже содержит:
   - раздачу `dist/` с SPA-фолбэком на `index.html`;
   - `location /api/` → проксирование на `api.coingecko.com/api/v3` (замена Vite-прокси);
   - `no-cache` для `/news.json`, чтобы обновления ленты доходили сразу.

3. **TLS**
   ```bash
   sudo certbot --nginx -d example.com -d www.example.com
   ```

4. **(Опционально) автообновление ленты новостей**

   Если нужна живая лента, а не статический `news.json` из репозитория:
   ```bash
   cd script
   python3 -m venv venv
   ./venv/bin/pip install -r requirements.txt
   # + Ollama с моделью llama3.2:3b (https://ollama.com) — новости классифицирует локальная LLM
   ```
   Дальше — `deploy/alpha-matrix-news.service.template` (systemd-юнит для
   `news_brain.py`, RSS-источники). `NEWS_OUTPUT_FILE` в юните должен указывать на
   `.../dist/news.json`, чтобы Nginx отдавал именно обновляемый файл.

   `script/twitter_stream.py` в этот юнит намеренно не включён — это отдельный, более
   хрупкий модуль на Selenium-скрапинге Google-поиска; включайте его в автозапуск только
   осознанно (детали и риски — в `ARCHITECTURE.md`).

## Домен ещё не выбран?

В `deploy/nginx.conf.template` и командах выше замените `YOUR_DOMAIN` / `example.com` на
реальное имя, когда оно появится — остальная конфигурация от домена не зависит.
