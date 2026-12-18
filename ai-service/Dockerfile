# MedLink research-model service for a public HTTPS deployment (Cloud Run behind Firebase Hosting `/api/assessment`).
# Local development keeps using `python app.py` on 127.0.0.1; this image only changes how the same app is served.
# Build: docker build -t medlink-ai ai-service   (needs internet once to fetch the public UCI data if ai-service/data is empty)
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt gunicorn==23.0.0
COPY . .
# Use the verified local data/model when present; otherwise fetch the public UCI files (SHA-256 checked) and retrain.
# --train fails the build if the published holdout result does not reproduce.
RUN python bootstrap.py --check || (python bootstrap.py --fetch && python bootstrap.py --train --check)
RUN useradd --create-home medlink && chown -R medlink /app
USER medlink
# Cloud Run sets PORT. One worker keeps a single model copy in memory; the service is stateless.
CMD exec gunicorn --bind "0.0.0.0:${PORT:-8080}" --workers 1 --threads 4 --timeout 30 app:app
