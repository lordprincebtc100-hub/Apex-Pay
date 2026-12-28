FROM python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd --system --uid 10001 apex && mkdir /data && chown apex /data
COPY apexpay ./apexpay
USER apex
ENV APEX_DB_PATH=/data/apex.sqlite3
EXPOSE 8080
CMD ["uvicorn","apexpay.api:from_env","--factory","--host","0.0.0.0","--port","8080","--no-access-log"]
