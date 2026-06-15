FROM node:18-alpine

RUN apk add --no-cache tzdata && \
    cp /usr/share/zoneinfo/Europe/Berlin /etc/localtime && \
    echo "Europe/Berlin" > /etc/timezone

RUN apk add --no-cache \
    linux-headers python3 py3-pip python3-dev \
    make g++ bash git curl sudo && \
    pip3 install --break-system-packages setuptools wheel pyserial adafruit-io && \
    git clone https://github.com/Seeed-Studio/grove.py && \
    cd grove.py && pip3 install --break-system-packages .

WORKDIR /opt/thing

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

CMD ["npm", "start"]
