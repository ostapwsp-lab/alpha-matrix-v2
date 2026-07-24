import json
import os
import time
import ollama
from datetime import datetime

from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

# ===================== НАСТРОЙКИ =====================
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
OUTPUT_FILE = os.environ.get("NEWS_OUTPUT_FILE") or os.path.join(SCRIPT_DIR, "..", "public", "news.json")
MAX_EVENTS_IN_FILE = 200
CHECK_INTERVAL = 90 

TARGETS = {
    "elonmusk": "https://www.google.com/search?q=elon+musk+latest+tweet+posts",
    "Reuters": "https://www.google.com/search?q=reuters+crypto+news+latest",
    "realDonaldTrump": "https://www.google.com/search?q=donald+trump+truth+social+latest+posts",
    "MicroStrategy": "https://www.google.com/search?q=microstrategy+bitcoin+buying+news+latest",
    "BlackRock": "https://www.google.com/search?q=blackrock+crypto+etf+fund+news+latest",
    "JeffBezos": "https://www.google.com/search?q=jeff+bezos+amazon+shares+news+latest",
    "IPO_Alerts": "https://www.google.com/search?q=upcoming+ipo+stock+market+listings+news",
    "Venture_Capital": "https://www.google.com/search?q=major+funding+rounds+investments+acquisitions+news"
}

# ANSI цвета для красивого вывода в консоль Windows
class Colors:
    GREEN = '\033[92m'
    CYAN = '\033[96m'
    YELLOW = '\033[93m'
    RED = '\033[91m'
    BOLD = '\033[1m'
    UNDERLINE = '\033[4m'
    END = '\033[0m'

# ===================== ИНИЦИАЛИЗАЦИЯ БРАУЗЕРА =====================

def create_driver():
    chrome_options = Options()
    chrome_options.add_argument("--headless=new")
    chrome_options.add_argument("--disable-gpu")
    chrome_options.add_argument("--no-sandbox")
    chrome_options.add_argument("--window-size=1920,1080")
    chrome_options.add_argument("user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36")
    return webdriver.Chrome(options=chrome_options)

# ===================== СБОР ДАННЫХ ЧЕРЕЗ GOOGLE =====================

def fetch_google_data(driver, username, url):
    """Собирает текст страницы И список всех найденных ссылок"""
    try:
        print(f"  -> Браузер загружает Google для {username}...")
        driver.get(url)
        
        WebDriverWait(driver, 10).until(
            EC.presence_of_element_located((By.TAG_NAME, "body"))
        )
        
        page_text = driver.find_element(By.TAG_NAME, "body").text
        
        # Собираем ссылки из выдачи, отсекая мусорные ссылки самого Google
        links = []
        elements = driver.find_elements(By.XPATH, "//a[@href]")
        for elem in elements:
            href = elem.get_attribute("href")
            if href and "google.com" not in href and href.startswith("http"):
                links.append(href)
                
        # Ограничиваем топ-15 ссылок, чтобы не раздувать контекст
        return page_text, links[:15]
    except Exception as e:
        print(f"     [!] Ошибка Selenium при запросе к Google ({username}): {e}")
    return "", []

# ===================== ОБРАБОТКА ЛАМОЙ =====================

def process_page_with_llama(raw_text, links, username, default_url):
    """Лама анализирует текст и сопоставляет новость с правильной ссылкой"""
    
    # Превращаем список ссылок в текст для Ламы
    links_context = "\n".join([f"- {l}" for l in links])
    
    prompt = (
        f"Ты — аналитик Bloomberg. Изучи текст поисковой выдачи Google по теме: {username}.\n\n"
        f"ТЕКСТ СТРАНИЦЫ:\n\"\"\"\n{raw_text[:3500]}\n\"\"\"\n\n"
        f"СПИСОК НАЙДЕННЫХ ССЫЛОК:\n{links_context}\n\n"
        f"ТВОЯ ЗАДАЧА:\n"
        f"1. Найди самое свежее финансовое или маркет-событие.\n"
        f"2. Сформулируй суть на английском в одно предложение.\n"
        f"3. Выбери из списка самую подходящую ссылку (URL) для этой новости. Если точного совпадения нет, верни пустую строку в поле link.\n"
        f"4. Определи сентимент (BULLISH, BEARISH, NEUTRAL).\n\n"
        f"Верни СТРОГО JSON-объект:\n"
        f"{{\n"
        f"  \"type\": \"BULLISH\",\n"
        f"  \"text\": \"One sentence summary in English.\",\n"
        f"  \"link\": \"http://...\"\n"
        f"}}"
    )

    try:
        response = ollama.chat(
            model='llama3.2:3b',
            messages=[
                {"role": "system", "content": "Ты финансовый ИИ-модуль. Отвечаешь исключительно валидным JSON."},
                {"role": "user", "content": prompt}
            ],
            format="json",
            options={"temperature": 0.0}
        )
        
        result_json = json.loads(response['message']['content'].strip())
        
        # Если Лама не смогла выбрать ссылку, ставим базовый поисковый URL как заглушку
        final_link = result_json.get('link', '').strip()
        if not final_link or "http" not in final_link:
            final_link = default_url

        return {
            "type": result_json.get('type', 'NEUTRAL').upper(),
            "text": result_json.get('text', '').strip(),
            "link": final_link,
            "src": f"@{username}"
        }
    except Exception:
        return None

def is_duplicate_by_llama(new_text, existing_texts):
    if not existing_texts:
        return False
    sample_context = "\n".join([f"- {t}" for t in list(existing_texts)[:15]])
    prompt = (
        f"Последние новости:\n{sample_context}\n\n"
        f"Новая новость: \"{new_text}\"\n\n"
        f"Это дубликат того же события? Ответь JSON:\n"
        f"{{\n"
        f"  \"is_duplicate\": true или false\n"
        f"}}"
    )
    try:
        response = ollama.chat(
            model='llama3.2:3b',
            messages=[
                {"role": "system", "content": "Ты модуль дедупликации. Отвечаешь только JSON."},
                {"role": "user", "content": prompt}
            ],
            format="json",
            options={"temperature": 0.0}
        )
        result = json.loads(response['message']['content'].strip())
        return result.get('is_duplicate', False)
    except Exception:
        return False

# ===================== ЦИКЛ МОНИТОРИНГА =====================

def load_events():
    if not os.path.exists(OUTPUT_FILE):
        return [], set()
    try:
        with open(OUTPUT_FILE, "r", encoding="utf-8") as f:
            events = json.load(f)
        return events, {e.get("text", "").strip().lower() for e in events if e.get("text")}
    except Exception:
        return [], set()

def save_events(events):
    events = events[:MAX_EVENTS_IN_FILE]
    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(events, f, ensure_ascii=False, indent=2)

def monitor_loop():
    print(f"Запуск Стримера с поддержкой Ссылок и Цветов (Интервал: {CHECK_INTERVAL} сек)...\n")
    driver = create_driver()
    first_run = True

    try:
        while True:
            events, seen_texts = load_events()
            new_count = 0

            for username, url in TARGETS.items():
                google_html_text, extracted_links = fetch_google_data(driver, username, url)
                
                if not google_html_text:
                    continue
                    
                print(f"   [Инфо] Данные получены. Llama 3.2 связывает новость со ссылками...")
                event = process_page_with_llama(google_html_text, extracted_links, username, url)
                
                if not event or not event['text'] or len(event['text']) < 12:
                    continue
                    
                text_key = event['text'].strip().lower()
                
                if text_key in seen_texts and not first_run:
                    continue
                
                if not first_run and is_duplicate_by_llama(event['text'], seen_texts):
                    print(f"   [Фильтр] Смысловой дубликат для {username} пропущен.")
                    continue

                # Подбираем цвет под тип сигнала
                sig_color = Colors.GREEN if event['type'] == 'BULLISH' else (Colors.RED if event['type'] == 'BEARISH' else Colors.YELLOW)

                timestamp = datetime.now().strftime('%H:%M:%S')
                print(f"\n🔥 [{timestamp}] НОВАЯ КАРТОЧКА по {username}:")
                print(f"   Сигнал: {sig_color}{Colors.BOLD}{event['type']}{Colors.END}")
                print(f"   Суть: {event['text']}")
                # Выделяем ссылку цветом CYAN и подчеркиванием в консоли!
                print(f"   Ссылка: {Colors.CYAN}{Colors.UNDERLINE}{event['link']}{Colors.END}")

                event['id'] = f"goog_sel_{int(time.time() * 1000)}"
                event['published'] = datetime.utcnow().isoformat() + "Z"

                if text_key not in seen_texts:
                    events.insert(0, event)
                    seen_texts.add(text_key)
                    new_count += 1
                
                time.sleep(5)

            first_run = False

            if new_count > 0:
                save_events(events)
                print(f"\n[Успех] Добавлено {new_count} событий со ссылками в news.json.")
            else:
                print(f"\n[{datetime.now().strftime('%H:%M:%S')}] Новых трендов нет.")

            time.sleep(CHECK_INTERVAL)
            
    except KeyboardInterrupt:
        print("\nОстановка...")
    finally:
        driver.quit()

if __name__ == "__main__":
    monitor_loop()