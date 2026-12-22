#!/bin/sh
# Tests the file handling (move, bin, zip, duplicates...) on any computer with Java.
set -e
cd "$(dirname "$0")/.."
out=$(mktemp -d)
javac -encoding UTF-8 -d "$out" android/app/src/main/java/com/zukonium/somewhere/FileCore.java android/app/src/main/java/com/zukonium/somewhere/SafeCore.java android/app/src/main/java/com/zukonium/somewhere/WordsCore.java test/FileCoreTest.java test/SafeCoreTest.java test/WordsCoreTest.java
java -Dfile.encoding=UTF-8 -Dsun.jnu.encoding=UTF-8 -cp "$out" FileCoreTest "$out/scan.json"
java -Dfile.encoding=UTF-8 -Dsun.jnu.encoding=UTF-8 -cp "$out" SafeCoreTest
java -Dfile.encoding=UTF-8 -Dsun.jnu.encoding=UTF-8 -cp "$out" WordsCoreTest
node -e 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log("scan output is valid JSON")' "$out/scan.json"
