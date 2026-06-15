#!/bin/sh

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# stop semantic matchmaking module

docker build --network host . -t semantic_matchmaking:1.0
docker run --name semantic_matchmaking -d --network host --restart=always --env-file ./.env -t semantic_matchmaking:1.0
