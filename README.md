Índice
======

* Objetivo
* Tecnologias utilizadas
* Primeiros passos
* Guia para contribuição


Objetivo
========

O Device Checker Monitor (DCM) centraliza o monitoramento de dispositivos e unidades, apresentando informações de disponibilidade, incidentes e inventário.

Funcionalidades
---------------

1. Monitoramento
* Dashboard com indicadores, disponibilidade e estado dos dispositivos.
* Consulta de alertas, tickets e incidentes prioritários.

2. Gestão
* Cadastro de dispositivos, usuários, locais e regras de monitoramento.


Tecnologias utilizadas
======================

* Backend: Java 27 e Spring Boot
* Frontend: Angular
* Banco de dados: PostgreSQL
* Ambiente: Docker Compose


Primeiros passos
================

Pré-requisitos:
---------------

* Git
* Docker com Docker Compose
* Neon CLI, caso utilize o Neon PostgreSQL

Passos rápidos
--------------

* Clone o repositório:
  `git clone https://github.com/yuriigu/device-checker-monitor.git`
* Acesse a pasta:
  `cd device-checker-monitor`
* Configure o arquivo `.env`.
* Inicie os serviços:
  `docker compose up --build`
* Acesse a aplicação em `http://localhost:3000` (com `PORT=3000` configurado no `.env`).

> Observação: o Docker Compose inicia o frontend, a API e o banco de dados. As migrations do Flyway são executadas na inicialização da API.

Neon PostgreSQL
===============

Para conectar ao Neon, autentique com `neon login` e execute `neon deploy` na raiz do projeto. O CLI grava `DATABASE_URL` no `.env`; o backend converte essa URL para o formato JDBC e o Docker Compose a repassa à API.

Os arquivos `.env` e `.env.local` são locais e não devem ser enviados ao Git.


Guia para contribuição
======================

Consulte o arquivo `CONTRIBUTING` para conhecer os padrões de branch, commits e pull requests.
