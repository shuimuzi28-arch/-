#!/usr/bin/env python3
"""把项目根目录的静态站点编译为可安装的 Android APK（离线 WebView 壳）。

依赖：JDK 17 + Android SDK platform 34 + build-tools 34.0.0
用法：python android/build-apk.py [--sdk PATH] [--jdk PATH] [--out PATH] [--keystore PATH]
"""
import argparse
import os
import shutil
import subprocess
import sys
import zipfile

PROJECT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ANDROID = os.path.dirname(os.path.abspath(__file__))
WORK = os.environ.get('TEMP', '/tmp')
BUILD_ROOT = os.path.join(WORK, 'flashword-apk-build')
APP = os.path.join(BUILD_ROOT, 'app')
BUILD = os.path.join(APP, 'build')

EXCLUDE_ASSETS = {
    'assets/character/corner.png',
    'assets/character/portrait.png',
}
EXCLUDE_DIRS = {'assets/character/poses-sample'}


def run(cmd):
    print('+', ' '.join(cmd), flush=True)
    subprocess.run(cmd, check=True)


def tool(bt, name):
    return os.path.join(bt, name + '.exe')


def sync_site():
    public = os.path.join(APP, 'assets', 'public')
    if os.path.exists(public):
        shutil.rmtree(public)
    os.makedirs(public, exist_ok=True)
    for name in ('index.html', 'manifest.webmanifest', 'sw.js'):
        shutil.copy2(os.path.join(PROJECT, name), os.path.join(public, name))
    for name in ('src', 'assets'):
        shutil.copytree(os.path.join(PROJECT, name), os.path.join(public, name))
    for rel in EXCLUDE_ASSETS:
        p = os.path.join(public, *rel.split('/'))
        if os.path.exists(p):
            os.remove(p)
    for rel in EXCLUDE_DIRS:
        p = os.path.join(public, *rel.split('/'))
        if os.path.isdir(p):
            shutil.rmtree(p)
    for name in ('AndroidManifest.xml', 'res', 'java'):
        src = os.path.join(ANDROID, name)
        dst = os.path.join(APP, name)
        if os.path.exists(dst):
            shutil.rmtree(dst) if os.path.isdir(dst) else os.remove(dst)
        if os.path.isdir(src):
            shutil.copytree(src, dst)
        else:
            shutil.copy2(src, dst)


def main():
    ap = argparse.ArgumentParser()
    default_root = os.path.join(os.environ.get('LOCALAPPDATA', WORK), 'Temp', 'flashword-apk')
    ap.add_argument('--sdk', default=os.path.join(default_root, 'sdk'))
    ap.add_argument('--jdk', default=os.environ.get('JAVA_HOME') or os.path.join(default_root, 'jdk', 'jdk-17.0.21.1+2'))
    ap.add_argument('--keystore', default=os.path.join(ANDROID, 'flashword.keystore'))
    ap.add_argument('--out', default=os.path.join(PROJECT, 'FlashWord-v1.5.1.apk'))
    args = ap.parse_args()

    sdk = os.path.abspath(args.sdk)
    jdk = os.path.abspath(args.jdk)
    bt = os.path.join(sdk, 'build-tools', '34.0.0')
    android_jar = os.path.join(sdk, 'platforms', 'android-34', 'android.jar')
    javabin = os.path.join(jdk, 'bin')
    for path in (android_jar, tool(bt, 'aapt2'), tool(bt, 'zipalign'),
                 os.path.join(bt, 'lib', 'd8.jar'), os.path.join(bt, 'lib', 'apksigner.jar')):
        if not os.path.exists(path):
            sys.exit('缺少构建工具：' + path)

    sync_site()
    if os.path.exists(BUILD):
        shutil.rmtree(BUILD)
    os.makedirs(BUILD, exist_ok=True)

    compiled = os.path.join(BUILD, 'res.zip')
    run([tool(bt, 'aapt2'), 'compile', '--dir', os.path.join(APP, 'res'), '-o', compiled])

    flatdir = os.path.join(BUILD, 'flat')
    os.makedirs(flatdir, exist_ok=True)
    with zipfile.ZipFile(compiled, 'r') as zf:
        zf.extractall(flatdir)
    flats = [os.path.join(flatdir, f) for f in os.listdir(flatdir) if f.endswith('.flat')]

    gen = os.path.join(BUILD, 'gen')
    os.makedirs(gen, exist_ok=True)
    base = os.path.join(BUILD, 'base.apk')
    run([
        tool(bt, 'aapt2'), 'link', '-o', base,
        '-I', android_jar,
        '--manifest', os.path.join(APP, 'AndroidManifest.xml'),
        '--min-sdk-version', '24',
        '--target-sdk-version', '34',
        '--java', gen
    ] + flats)

    classes = os.path.join(BUILD, 'classes')
    os.makedirs(classes, exist_ok=True)
    srcs = []
    for root in (os.path.join(APP, 'java'), gen):
        for dirpath, _, filenames in os.walk(root):
            srcs += [os.path.join(dirpath, f) for f in filenames if f.endswith('.java')]
    run([
        os.path.join(javabin, 'javac.exe'),
        '-source', '8', '-target', '8', '-Xlint:-options', '-encoding', 'UTF-8',
        '-cp', android_jar, '-d', classes
    ] + srcs)

    dexdir = os.path.join(BUILD, 'dex')
    os.makedirs(dexdir, exist_ok=True)
    classfiles = []
    for dirpath, _, filenames in os.walk(classes):
        classfiles += [os.path.join(dirpath, f) for f in filenames if f.endswith('.class')]
    run([
        os.path.join(javabin, 'java.exe'),
        '-cp', os.path.join(bt, 'lib', 'd8.jar'),
        'com.android.tools.r8.D8', '--min-api', '24',
        '--lib', android_jar, '--output', dexdir
    ] + classfiles)

    unsigned = os.path.join(BUILD, 'unsigned.apk')
    with zipfile.ZipFile(base, 'r') as zin, zipfile.ZipFile(unsigned, 'w', zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            zi = zipfile.ZipInfo(item.filename, date_time=item.date_time)
            zi.compress_type = zipfile.ZIP_STORED if item.filename == 'resources.arsc' else zipfile.ZIP_DEFLATED
            zout.writestr(zi, zin.read(item.filename))
        zout.write(os.path.join(dexdir, 'classes.dex'), 'classes.dex')
        assets = os.path.join(APP, 'assets')
        for dirpath, _, filenames in os.walk(assets):
            for f in filenames:
                full = os.path.join(dirpath, f)
                rel = 'assets/' + os.path.relpath(full, assets).replace('\\', '/')
                ext = os.path.splitext(f)[1].lower()
                zi = zipfile.ZipInfo(rel, date_time=(2026, 12, 31, 0, 0, 0))
                zi.compress_type = zipfile.ZIP_STORED if ext in ('.png', '.webp', '.jpg') else zipfile.ZIP_DEFLATED
                with open(full, 'rb') as fp:
                    zout.writestr(zi, fp.read())

    aligned = os.path.join(BUILD, 'aligned.apk')
    run([tool(bt, 'zipalign'), '-p', '-f', '4', unsigned, aligned])

    ks = os.path.abspath(args.keystore)
    if not os.path.exists(ks):
        os.makedirs(os.path.dirname(ks), exist_ok=True)
        run([
            os.path.join(javabin, 'keytool.exe'), '-genkeypair',
            '-keystore', ks, '-storepass', 'flashword', '-keypass', 'flashword',
            '-alias', 'flashword', '-keyalg', 'RSA', '-keysize', '2048',
            '-validity', '10000', '-dname', 'CN=FlashWord, OU=Personal, O=Personal, L=CN, ST=CN, C=CN'
        ])
    signer = [os.path.join(javabin, 'java.exe'), '-jar', os.path.join(bt, 'lib', 'apksigner.jar')]
    out = os.path.abspath(args.out)
    run(signer + [
        'sign', '--ks', ks, '--ks-pass', 'pass:flashword', '--key-pass', 'pass:flashword',
        '--v1-signing-enabled', 'true', '--v2-signing-enabled', 'true', '--out', out, aligned
    ])
    run(signer + ['verify', '--print-certs', out])
    print('APK:', out, os.path.getsize(out), 'bytes')


if __name__ == '__main__':
    main()
