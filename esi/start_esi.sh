#!/bin/sh

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# stop esi module

docker build --network host . -t esi:1.0
docker run -p 3003:3003 -p 3004:3004 -d --restart=always --name esi esi:1.0
