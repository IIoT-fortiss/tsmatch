#!/bin/bash

docker build . -t tsmatch-api:1.0
docker run -d -p 5001:5001 --env-file=.env --restart=always tsmatch-api:1.0
