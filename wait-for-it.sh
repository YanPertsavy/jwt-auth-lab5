#!/bin/bash
# usage: wait-for-it.sh <host> <port> -- <command...>
host="$1"
port="$2"
shift 2
[ "$1" = "--" ] && shift

until (echo > /dev/tcp/$host/$port) &> /dev/null; do
  echo "MSSQL is unavailable on $host:$port"
  sleep 1
done

echo "MSSQL port is open"
exec "$@"
