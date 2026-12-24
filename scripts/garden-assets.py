"""Fetch only the CC0 Poly Haven models used by garden.py."""
import concurrent.futures
import hashlib
import json
from pathlib import Path
from urllib.request import Request, urlopen

ASSETS = """
anthurium_botany_01 pachira_aquatica_01 shrub_02 shrub_03 periwinkle_plant
flower_gazania flower_ursinia flower_empodium shrub_sorrel_01 grass_bermuda_01
grass_medium_02 searsia_lucida crystalline_iceplant flower_stinkkruid
""".split()


def fetch(url):
    request = Request(url, headers={'User-Agent': 'Aarambika-Archviz/1.0 (local Blender build)'})
    with urlopen(request, timeout=60) as response:
        return response.read()


def download(name):
    asset = json.loads(fetch('https://api.polyhaven.com/files/' + name))['gltf']['1k']['gltf']
    folder = Path(__file__).resolve().parents[1] / 'artifacts/assets/garden' / name
    for file, meta in [(name + '.gltf', asset), *asset['include'].items()]:
        dest = (folder / file).resolve()
        if not dest.is_relative_to(folder.resolve()) or not meta['url'].startswith('https://dl.polyhaven.org/'):
            raise ValueError(file)
        if dest.exists() and hashlib.md5(dest.read_bytes()).hexdigest() == meta['md5']:
            continue
        data = fetch(meta['url'])
        if hashlib.md5(data).hexdigest() != meta['md5']:
            raise ValueError(f'Incomplete asset {file}')
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
    print(name, 'verified')


if __name__ == '__main__':
    with concurrent.futures.ThreadPoolExecutor(5) as pool:
        list(pool.map(download, ASSETS))
