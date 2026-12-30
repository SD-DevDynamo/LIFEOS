"""Password reset delivery: SMTP when configured, the terminal in development."""

import logging
import smtplib
import sys
from email.message import EmailMessage

from app.config import get_settings

log = logging.getLogger("lifeos.mail")


def send_password_reset(to: str, link: str) -> None:
    settings = get_settings()
    if settings.smtp_configured:
        msg = EmailMessage()
        msg["Subject"] = "Reset your LifeOS password"
        msg["From"] = settings.smtp_from
        msg["To"] = to
        msg.set_content(
            "Someone asked to reset the password for your LifeOS account.\n\n"
            f"Open this link within {settings.reset_token_minutes} minutes to choose a new one:\n"
            f"{link}\n\n"
            "If this wasn't you, you can ignore this email."
        )
        try:
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as smtp:
                if settings.smtp_starttls:
                    smtp.starttls()
                if settings.smtp_username:
                    smtp.login(settings.smtp_username, settings.smtp_password)
                smtp.send_message(msg)
        except (smtplib.SMTPException, OSError):
            log.warning("Password reset email could not be sent")
        return

    if not settings.is_production:
        # Development only: the spec asks for the link in the backend terminal.
        print(f"\n[dev] Password reset link: {link}\n", file=sys.stderr, flush=True)
