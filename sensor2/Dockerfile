FROM alpine:latest

ENV TZ=Europe/Minsk
RUN ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone

RUN     apt-get update \
    &&  apt-get install -y \
            locales \
            nodejs \
            npm \
            sudo \
    &&  rm -rf /var/lib/apt/lists/* \
    &&  localedef -i en_US -c -f UTF-8 -A /usr/share/locale/locale.alias en_US.UTF-8
ENV     LANG en_US.utf8

#  create installation directory

WORKDIR /opt/sensor2

COPY    . .

RUN     npm install \
    &&  npm run build
CMD  npm start
