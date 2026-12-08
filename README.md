Índice
======

* Objetivo
* Tecnologias utilizadas
* Primeiros passos
* Deploy (Vercel, Render e Neon)
* Contribuidores
* Guia para contribuição


Objetivo
========

O Device Checker Monitor (DCM) tem como objetivo centralizar o monitoramento e a gestão de dispositivos e locais. A aplicação reúne informações de disponibilidade, alertas, regras e inventário em um só lugar, facilitando o acompanhamento da infraestrutura.

Funcionalidades
---------------

1. Monitoramento
* Dashboard com indicadores e estado dos dispositivos.
* Consulta de alertas, tickets e incidentes prioritários.

2. Gestão
* Gestão de dispositivos, usuários, locais e regras de monitoramento.
* Inventário unificado para consulta dos itens cadastrados.


Tecnologias utilizadas
======================

* Backend: Java 27, Spring Boot e Flyway
* Frontend: Angular
* Banco de dados: PostgreSQL; Neon PostgreSQL para o ambiente hospedado
* Deploy: Render (API) e Vercel (frontend)
* Desenvolvimento local: Docker Compose


Primeiros passos
================

Pré-requisitos:
---------------

* Git
* Docker com Docker Compose
* Java 27 e Node.js 22 somente para executar backend ou frontend fora do Docker

Passos rápidos
--------------

* Clone o repositório:
  `git clone https://github.com/yuriigu/device-checker-monitor.git`
* Acesse a pasta:
  `cd device-checker-monitor`
* Confira se o arquivo `.env.local` está disponível e contém apenas configurações locais de desenvolvimento. Não coloque nele credenciais de produção.
* Inicie os serviços:
  `docker compose --env-file .env.local up --build -d`
* Confira os serviços:
  `docker compose --env-file .env.local ps`
* Acompanhe os logs da API, se necessário:
  `docker compose --env-file .env.local logs -f api`

Endereços locais:
-----------------

* Frontend: `http://localhost:3001`
* API: `http://localhost:3000`
* PostgreSQL: `localhost:5434` no host; a API acessa o banco pelo serviço `db:5432`.
* pgAdmin: `http://localhost:5050`

O Docker Compose inicia o frontend, a API, o PostgreSQL e o pgAdmin. As migrations do Flyway são executadas automaticamente quando a API inicia. Para parar os serviços sem apagar o volume do banco, use:

`docker compose --env-file .env.local down`


Deploy (Vercel, Render e Neon)
==============================

Frontend — Vercel
-----------------

O frontend Angular é publicado na Vercel. Configure a raiz do projeto como `frontend`, use `npm run build` como comando de build e `dist/device-checker-front/browser` como diretório de saída. O arquivo `frontend/vercel.json` encaminha as requisições `/api/*` para `https://device-checker-monitor-api.onrender.com/api/:path*`.

Backend — Render
----------------

A API Spring Boot é executada a partir de `backend/Dockerfile` e escuta na porta `3000`. O repositório não contém um `render.yaml`; configure o serviço e suas variáveis de ambiente no painel do Render. Para produção, configure `DATABASE_URL` com a conexão do Neon e defina um `JWT_SECRET` forte e exclusivo. Não use os valores de desenvolvimento local.

Banco de dados — Neon
--------------------

O Neon fornece o PostgreSQL gerenciado usado pelo ambiente hospedado. Cadastre a URL de conexão do Neon como variável secreta `DATABASE_URL` no Render. O backend converte essa URL para o formato JDBC. No desenvolvimento local, o Compose usa o PostgreSQL do serviço `db`; não é necessário conectar o banco local ao Neon.

As credenciais e URLs de produção devem ser configuradas nos painéis do Render e do Neon, nunca no README ou no `.env.local`.


Contribuidores
==============

O projeto recebe contribuições de código, testes, documentação e revisão. O fluxo recomendado — branches, padrão de commits e pull requests — está descrito em `CONTRIBUTING`. Em resumo, crie uma branch a partir de `develop`, use o padrão de nome definido no guia e envie um pull request para revisão antes do merge.


Guia para contribuição
======================

Consulte [CONTRIBUTING](./CONTRIBUTING) para conhecer os padrões de branches, commits, versionamento e pull requests.

======================

Consulte [CONTRIBUTING](./CONTRIBUTING) para conhecer os padrões de branches, commits, versionamento e pull requests.
