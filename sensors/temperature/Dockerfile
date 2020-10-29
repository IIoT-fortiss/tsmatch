FROM alpine:latest

ENV TZ=Europe/Minsk
RUN ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone

RUN     apk update \
    &&  apk add --no-cache --update \
            nodejs \
            npm

#  create installation directory

WORKDIR /opt/sensor

COPY    . .

RUN     npm install \
    &&  npm run build
CMD  npm start
