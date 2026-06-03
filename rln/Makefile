.PHONY: build test up down logs shell circuits real-proof

build:
	docker compose build

test:
	docker compose run --rm app npm test

up:
	docker compose up app

down:
	docker compose down

logs:
	docker compose logs app

shell:
	docker compose run --rm app sh

circuits:
	docker compose run --rm circuits

real-proof:
	docker compose run --rm circuits node scripts/prove-real-rln.mjs
