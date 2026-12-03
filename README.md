# Mantra (zhaw-iwi)

Web service for compiling and running programs. Part of the codeboard.io project.

Mantra runs every compile and run in its own Docker container, through the Docker Remote API. It supports Java, Java-JUnit, Python and Python-UnitTest; only the Codeboard backend calls it.

## Requirements

- Node.js 24
- Docker with the Remote API on `127.0.0.1:4243`
- The images `cobo/java` and `cobo/python` from [codeboard_docker](https://github.com/zhaw-iwi/codeboard_docker)

### Docker Remote API

Let the Docker daemon also listen on TCP, e.g. with a systemd override (`systemctl edit docker`):

```
[Service]
ExecStart=
ExecStart=/usr/bin/dockerd -H fd:// -H tcp://127.0.0.1:4243
```

**Important**: use `127.0.0.1`, never `0.0.0.0`. The API controls the whole machine; only the server itself may reach it.

### Docker images

```
git clone https://github.com/zhaw-iwi/codeboard_docker.git
cd codeboard_docker
./build_all_docker.sh
docker images   # cobo/ubuntu, cobo/java, cobo/python
```

The containers run as user `mantra` (uid 2507, gid 2506), who must be able to write the project folders.

## Installation

```
git clone https://github.com/zhaw-iwi/mantra.git
cd mantra
npm install
npm start
```

## Configuration

Mantra reads `.env` in the repo folder, if it exists; variables set in the environment take precedence. Every variable is optional, the defaults are for production.

| Variable                   | Default                  | Meaning                                                             |
| -------------------------- | ------------------------ | ------------------------------------------------------------------- |
| `NODE_ENV`                 | `development`            | Express mode (`production` hides error details)                     |
| `PORT`                     | `9090`                   | Port Mantra listens on                                              |
| `LISTEN_HOST`              | `127.0.0.1`              | Address Mantra listens on                                           |
| `SERVER_NAME`              | `m0`                     | Prefix of the mantra ids, unique per Mantra instance on the machine |
| `MANTRA_PATH`              | `/tmp/projects`          | Project folders, mounted into the containers                        |
| `LIBRARIES_HOST_SOURCE`    | `server/libraries`       | External libraries (jar files), mounted read-only                   |
| `LIBRARIES_CONTAINER_DEST` | `/home/mantra/libraries` | Folder of the libraries inside the containers                       |
| `DOCKER_API_HOST`          | `127.0.0.1`              | Docker Remote API                                                   |
| `DOCKER_API_PORT`          | `4243`                   | Docker Remote API                                                   |
| `DOCKER_USER`              | `mantra`                 | User inside the containers; `root` only for local development       |
| `DOCKER_MEMORY_LIMIT`      | `536870912` (512 MB)     | Memory of each container in bytes, without swap                     |
| `DOCKER_PIDS_LIMIT`        | `256`                    | Processes of each container                                         |
| `DOCKER_NPROC_SOFT`        | `1024`                   | nproc ulimit, shared by all containers of the same user             |
| `DOCKER_NPROC_HARD`        | `1536`                   | nproc ulimit, shared by all containers of the same user             |
| `COOKIE_SET`               | `true`                   | Send the cookie with the mantra id                                  |
| `COOKIE_NAME`              | `CoboMantraId`           | Name of that cookie                                                 |

## Cron jobs

The scripts in `scripts` remove old project folders and containers. Configure them with `crontab -e`:

```
SHELL=/bin/bash
PATH=/usr/local/bin:/usr/local/sbin:/sbin:/usr/sbin:/bin:/usr/bin
*/15 * * * * /path/to/mantra/scripts/mantra_cron_rm_folders.sh 45 /path/to/projects > /dev/null
*/15 * * * * /path/to/mantra/scripts/mantra_cron_rm_too_old_dockers.sh 1800 > /dev/null
```

`mantra_cron_rm_folders.sh` removes project folders older than 45 minutes (a mantra id is valid for 30 minutes). `mantra_cron_rm_too_old_dockers.sh` removes containers older than 1800 seconds, also those that were created but never started.

## Licensing

This project is available under the MIT license. See [LICENSE](LICENSE) for the full license text.

_Important_: This project may use 3rd party software which uses others licenses. If you're planning to use this project, make sure your use-case complies with all 3rd party licenses.
