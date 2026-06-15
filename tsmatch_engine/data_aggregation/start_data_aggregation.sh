#!/bin/sh

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# start data aggregation module

docker build --network host . -t data_aggregation:1.0
docker run --name data_aggregation -d --network host --restart=always --env-file ./.env -t data_aggregation:1.0
