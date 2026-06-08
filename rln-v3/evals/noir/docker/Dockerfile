FROM ubuntu:24.04

ARG NARGO_VERSION=1.0.0-beta.3
ARG BB_VERSION=0.82.2

ENV DEBIAN_FRONTEND=noninteractive
ENV PATH="/root/.nargo/bin:/root/.bb:$PATH"

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl git bash jq xz-utils nodejs npm libc++1 libc++abi1 libstdc++6 \
  && rm -rf /var/lib/apt/lists/*

RUN curl -L https://raw.githubusercontent.com/noir-lang/noirup/refs/heads/main/install | bash \
  && /root/.nargo/bin/noirup --version ${NARGO_VERSION} \
  && nargo --version

RUN curl -L https://raw.githubusercontent.com/AztecProtocol/aztec-packages/refs/heads/next/barretenberg/bbup/install | bash \
  && /root/.bb/bbup -v ${BB_VERSION} \
  && bb --version

CMD ["bash"]
