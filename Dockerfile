FROM python:3.12-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN mkdir -p /app/media && chown 65534:65534 /app/media
USER 65534:65534
CMD ["python","manage.py","runserver","0.0.0.0:8000","--noreload"]
