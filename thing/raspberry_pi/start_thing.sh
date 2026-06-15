#!/bin/sh

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# stop thing module

docker build --network host . -t thing:1.0
docker run --name thing -d --network host --restart=always \
    --device /dev/mem --device /dev/gpiomem \
    --cap-add SYS_RAWIO \
    --env-file ./.env -t thing:1.0
