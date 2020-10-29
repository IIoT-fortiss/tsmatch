FROM alpine:latest

ENV TZ=Europe/Minsk
RUN ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone

RUN     apk update \
    &&  apk add --no-cache \
            nodejs \
            npm \
            python3

#  create installation directory
WORKDIR /opt/sensor2

COPY    . .

RUN     npm install \
    &&  npm run build
CMD  npm start
