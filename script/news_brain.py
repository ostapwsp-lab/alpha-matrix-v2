import feedparser
import json
import time
import schedule
from datetime import datetime, timezone, timedelta
import os
import sys
from email.utils import parsedate_to_datetime
import requests

if sys.stdout.encoding and sys.stdout.encoding.lower() != "utf-8":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
OUTPUT_FILE = os.environ.get("NEWS_OUTPUT_FILE") or os.path.join(SCRIPT_DIR, "..", "public", "news.json")
REQUEST_TIMEOUT = 15

RSS_FEEDS = [
    ("Bloomberg Finance", "https://feeds.bloomberg.com/markets/news.rss"),
    ("CoinDesk", "https://www.coindesk.com/arc/outboundfeeds/rss/"),
    ("Decrypt", "https://decrypt.co/feed"),
    ("Cointelegraph", "https://cointelegraph.com/rss"),
    ("Reuters Business", "https://news.google.com/rss/topics/CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx6TVdZU0FtVnVHZ0pWVXlnQVAB?hl=en-US&gl=US&ceid=US:en"),  
    ("CryptoNews", "https://cryptonews.com/news/feed/"),
    ("Blockworks", "https://blockworks.co/feed"),
]

# ANSI цвета для терминала Windows / Linux
class Colors:
    GREEN = '\033[92m'
    CYAN = '\033[96m'
    YELLOW = '\033[93m'
    RED = '\033[91m'
    BOLD = '\033[1m'
    UNDERLINE = '\033[4m'
    END = '\033[0m'

def get_cutoff():
    return datetime.now(timezone.utc) - timedelta(hours=24)

def parse_published(published_str):
    if published_str:
        try:
            return parsedate_to_datetime(published_str).astimezone(timezone.utc)
        except Exception:
            pass
    return datetime.now(timezone.utc)

def is_within_24h(published_iso_str):
    try:
        dt = datetime.fromisoformat(published_iso_str.replace("Z", "+00:00"))
        return dt >= get_cutoff()
    except Exception:
        return True

def load_existing_news():
    if not os.path.exists(OUTPUT_FILE):
        return [], set()
    try:
        with open(OUTPUT_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
        if not isinstance(data, list):
            return [], set()
        fresh = [item for item in data if is_within_24h(item.get("published", ""))]
        removed = len(data) - len(fresh)
        if removed > 0:
            print(f"  Удалено {removed} записей старше 24 часов.")
        existing_keys = {
            (item.get("text", "").strip().lower(), item.get("src", "").strip())
            for item in fresh
        }
        return fresh, existing_keys
    except Exception as e:
        print(f"  ! Ошибка загрузки существующих новостей: {e}")
        return [], set()

def save_news(news_list):
    out_dir = os.path.dirname(OUTPUT_FILE)
    if out_dir:
        os.makedirs(out_dir, exist_ok=True)
    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(news_list, f, ensure_ascii=False, indent=2)

def fetch_all_headlines():
    all_news = []
    for source_name, url in RSS_FEEDS:
        try:
            response = requests.get(url, timeout=REQUEST_TIMEOUT, headers={
                'User-Agent': 'Mozilla/5.0 (compatible; RSS bot)'
            })
            response.raise_for_status()
            feed = feedparser.parse(response.content)
        except Exception as e:
            print(f"  ! Ошибка загрузки {source_name}: {e}")
            continue

        if not feed or not feed.entries:
            print(f"  ! Нет записей в {source_name}")
            continue

        for entry in feed.entries[:5]:
            title = getattr(entry, "title", "").strip()
            if not title:
                continue
            
            # ВЫТАСКИВАЕМ ССЫЛКУ ИЗ RSS ПОТОКА
            link = getattr(entry, "link", "").strip()
            
            published_str = entry.get("published", "")
            published_dt = parse_published(published_str)
            if published_dt < get_cutoff():
                continue
                
            all_news.append({
                "text": title,
                "src": source_name,
                "link": link, # Добавили поле в массив
                "published": published_dt.isoformat()
            })
    return all_news

BULLISH_KEYWORDS = [
    "surge", "surges", "soar", "soars", "rally", "rallies", "jump", "jumps",
    "gain", "gains", "gaining", "rise", "rises", "rising", "record high",
    "all-time high", "breakout", "bull", "bullish", "outperform", "beat",
    "beats", "exceed", "exceeds", "upgrade", "upgraded", "boom", "recovery",
    "recovers", "climb", "climbs", "rebound",
]

BEARISH_KEYWORDS = [
    "crash", "crashes", "plunge", "plunges", "plummet", "plummets", "drop",
    "drops", "slump", "slumps", "sink", "sinks", "fall", "falls", "falling",
    "decline", "declines", "bear", "bearish", "sell-off", "selloff", "loss",
    "losses", "downgrade", "downgraded", "miss", "misses", "recession",
    "collapse", "collapses", "warns", "warning", "tumble", "tumbles",
]

def classify_single(news_item):
    text_lower = news_item["text"].lower()
    bull_hits = sum(1 for kw in BULLISH_KEYWORDS if kw in text_lower)
    bear_hits = sum(1 for kw in BEARISH_KEYWORDS if kw in text_lower)

    if bull_hits > bear_hits:
        sig_type = "BULLISH"
    elif bear_hits > bull_hits:
        sig_type = "BEARISH"
    else:
        sig_type = "NEUTRAL"

    return {
        "type": sig_type,
        "text": news_item["text"],
        "src": news_item["src"],
    }

def classify_all(news_items):
    if not news_items:
        return []
    print(f"  Классифицирую {len(news_items)} новых заголовков по ключевым словам...")
    return [classify_single(item) for item in news_items]

def update_feed():
    print(f"[{datetime.now().strftime('%H:%M:%S')}] Обновляю новости...")

    existing_news, existing_keys = load_existing_news()
    fresh_headlines = fetch_all_headlines()
    if not fresh_headlines:
        print("  Нет новых заголовков из RSS.")
        save_news(existing_news)
        return

    new_headlines = []
    for item in fresh_headlines:
        key = (item["text"].strip().lower(), item["src"].strip())
        if key not in existing_keys:
            new_headlines.append(item)
            existing_keys.add(key)
        else:
            pass # Убрали лишний спам принтов дубликатов для чистоты консоли

    if not new_headlines:
        print("  Все свежие новости уже есть.")
        save_news(existing_news)
        return

    classified = classify_all(new_headlines)
    if not classified:
        print("  Классификация не дала результатов.")
        save_news(existing_news)
        return

    base_time = int(time.time() * 1000)
    for idx, item in enumerate(classified):
        original_text = new_headlines[idx].get("text", "")
        published_iso = new_headlines[idx].get("published", datetime.now(timezone.utc).isoformat())
        original_link = new_headlines[idx].get("link", "") # Ссылка, которую мы получили из RSS
        
        # Определяем цвет под тип сигнала
        sig_type = item.get("type", "NEUTRAL")
        sig_color = Colors.GREEN if sig_type == 'BULLISH' else (Colors.RED if sig_type == 'BEARISH' else Colors.YELLOW)
        
        # КРАСИВЫЙ ЦВЕТНОЙ ВЫВОД В КОНСОЛЬ
        print(f"\n🔥 Найдена новость из {item.get('src', 'Unknown')}:")
        print(f"   Сигнал: {sig_color}{Colors.BOLD}{sig_type}{Colors.END}")
        print(f"   Текст: {original_text}")
        print(f"   Ссылка: {Colors.CYAN}{Colors.UNDERLINE}{original_link}{Colors.END}")

        existing_news.append({
            "id": f"news_{base_time + idx}",
            "type": sig_type,
            "text": original_text,
            "src": item.get("src", "Unknown"),
            "link": original_link, # ЗАПИСЬ ССЫЛКИ В JSON ФАЙЛ
            "published": published_iso
        })

    existing_news.sort(key=lambda x: x.get("published", ""), reverse=True)
    save_news(existing_news)
    print(f"\n  -> Добавлено {len(classified)} новых записей. Всего за 24ч: {len(existing_news)}")

print("Запуск новостного мозга (RSS + классификация по ключевым словам)...")
update_feed()
schedule.every(5).minutes.do(update_feed)

while True:
    schedule.run_pending()
    time.sleep(10)