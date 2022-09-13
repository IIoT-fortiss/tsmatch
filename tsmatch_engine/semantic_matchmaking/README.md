# TSMatch Semantic Matchmaking Module
Semantic matchmaking of IoT semantic descriptions to ontology elements.

## Prerequisites
- Docker
- Set environment variables inside [.env](.env) file

## How to run?
Two scripts are provided to start and stop the matchmaking module.

To start:
```
chmod +x start_semantic_matchmaking.sh
./start_semantic_matchmaking.sh
```
To stop:
```
chmod +x stop_semantic_matchmaking.sh
./stop_semantic_matchmaking.sh
```

## How it works?
This module matches Internet of Things (IoT) Thing Descriptions (TD) written in any format to an IoT ontology data using one of the following approaches:
1. Sentence similarity based on [1] using an open-source implementation [2]
2. A Word2Vec (CBOW) based approach
3. K-Means clustering, using [2] word vectors and cosine distance as a notion of distance between clusters and data points

Using these algorithm, a semantic similarity score between two text is calculated. Please refer to 
[Semantic Matchmaking](src/service/TDToOntologyMatching.py) to see how these similarity scores 
are used for semantic matchmaking.

The semantic matchmaking is triggered in 3 ways:
1. Publish a TD over the "TOPIC_DISCOVERY"
2. Publish any message over "TOPIC_MATCHMAKING" for triggering a full matchmaking for all of the available IoT devices.
3. Importing a new ontology data via the ontology interface module. 

Then it creates an edge between matched ontology elements and sensors.

## Datasets
The datasets are created based on the [WoT Testing](https://github.com/w3c/wot-testing/tree/main/events) events and 
[OneDM playground](https://github.com/one-data-model/playground) datasets.
1. [Training dataset](dataset/training)
2. [Testing dataset](dataset/testing)
3. [Cleaned testing dataset](dataset/testing_cleaned)
4. [Baseline dataset](dataset/testing/ground_truth.txt)

#### References:
1. Li, Yuhua, et al. "Sentence similarity based on semantic nets and corpus statistics." IEEE transactions on knowledge and data engineering 18.8 (2006): 1138-1150.
2. Open source implementation of [1] by Chandra Sekhar Guntupalli: https://github.com/chanddu/Sentence-similarity-based-on-Semantic-nets-and-Corpus-Statistics-/blob/master/sentence_similarity.py 
