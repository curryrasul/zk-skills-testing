.PHONY: install compile test dev docker-build docker-test docker-up

install:
	npm ci

compile:
	npm run compile

test:
	npm test

dev:
	npm run dev

docker-build:
	docker compose build

docker-test:
	docker compose run --rm test

docker-up:
	docker compose up app
