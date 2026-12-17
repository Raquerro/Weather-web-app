
import logging
from pathlib import Path
from datetime import datetime
from .base_provider import BaseSMSProvider

sms_log = logging.getLogger("sms")


class MockSMSProvider(BaseSMSProvider):
    def send(self, phone: str, message: str) -> bool:
        try:
            file_path = Path(__file__).resolve().parent.parent / "message.txt"

            timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

            with open(file_path, "a", encoding="utf-8") as file:
                file.write(f"[{timestamp}]\n")
                file.write(f"Do: {phone}\n")
                file.write(message + "\n")
                file.write("-" * 50 + "\n")

            sms_log.info(f"[MOCK SMS - FILE] Zapisano wiadomość dla {phone}")
            return True

        except OSError:
            sms_log.exception("Nie udało się zapisać wiadomości do pliku")
            return False

