# Copyright (c) Guenter Sandner. Licensed under the MIT License.

#--------------------------------------------------
FROM    ubuntu

#--------------------------------------------------
#  install and configure PostgreSQL:

ENV     DEBIAN_FRONTEND=noninteractive

RUN     apt-get update \
    &&  apt-get install -y \
            locales \
            nodejs \
            npm \
            sudo \
    &&  rm -rf /var/lib/apt/lists/* \
    &&  localedef -i en_US -c -f UTF-8 -A /usr/share/locale/locale.alias en_US.UTF-8

ENV     LANG en_US.utf8


#--------------------------------------------------
#  create installation directory

WORKDIR /opt/tsmatchengine

COPY    . .

RUN     npm install \
    &&  npm run build

CMD     npm run service
