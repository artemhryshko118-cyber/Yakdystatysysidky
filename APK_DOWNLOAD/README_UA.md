# Як отримати справжній `app-debug.apk`

У середовищі веб-додатків Google AI Studio (React + Vite) немає Java, Gradle та Android SDK, тому справжній `.apk` не можна скомпілювати прямо всередині цього редактора (і тут навмисно немає порожнього/фейкового файлу).

Але проєкт уже повністю готовий до автоматичної збірки через GitHub Actions для твого репозиторію `artemhryshko118-cyber/Yakdystatysysidky`:

1. Натисни кнопку **GitHub** у чаті, щоб відправити цей проєкт у `artemhryshko118-cyber/Yakdystatysysidky`.
2. Відкрий репозиторій на GitHub (на телефоні в браузері теж працює!).
3. Перейди на вкладку **Actions** → **Build Android Debug APK** (збірка запуститься автоматично, триває ~2–3 хвилини).
4. Після зеленої галочки завантаж справжній `app-debug.apk` із розділу **Artifacts → APK_DOWNLOAD** або одразу зі сторінки **Releases → Дістати сусідку — Debug APK**.
5. Встанови `app-debug.apk` на свій Android-телефон.
