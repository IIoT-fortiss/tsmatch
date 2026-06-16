FROM node:18-bookworm-slim

RUN apt-get update --allow-insecure-repositories && \
    DEBIAN_FRONTEND=noninteractive apt-get install -y --allow-unauthenticated --no-install-recommends \
        tzdata python3 python3-pip python3-dev python3-setuptools \
        make g++ git curl \
        libsqlite3-dev \
    && cp /usr/share/zoneinfo/Europe/Berlin /etc/localtime \
    && echo "Europe/Berlin" > /etc/timezone \
    && rm -rf /var/lib/apt/lists/*

RUN pip3 install --break-system-packages \
        setuptools wheel pyserial adafruit-io adafruit-circuitpython-dht RPi.GPIO && \
    git clone https://github.com/Seeed-Studio/grove.py && \
    cd grove.py && pip3 install --break-system-packages . && \
    rm -rf grove.py

WORKDIR /opt/thing

COPY package*.json ./
ENV npm_config_sqlite=/usr
RUN npm install

COPY . .
RUN npm run build

CMD ["npm", "start"]
