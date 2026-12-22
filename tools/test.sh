#!/bin/sh
# Tests the file handling (move, bin, zip, duplicates...) on any computer with Java.
set -e
cd "$(dirname "$0")/.."
out=$(mktemp -d)
javac -encoding UTF-8 -d "$out" android/app/src/main/java/com/zukonium/somewhere/FileCore.java test/FileCoreTest.java
java -Dfile.encoding=UTF-8 -Dsun.jnu.encoding=UTF-8 -cp "$out" FileCoreTest "$out/scan.json"
node -e 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log("scan output is valid JSON")' "$out/scan.json"
