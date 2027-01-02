"""生成物の置き場所。どれも build/(git 管理外)の下で、build.sh が用意する。"""
import os

BUILD = os.environ.get("CG_BUILD", os.path.join(os.path.dirname(os.path.abspath(__file__)), "build"))
ASSETS = os.path.join(BUILD, "data", "assets")      # 人体・眉・まつ毛などの元データ(npm の ara3d-data)
FONTS = os.path.join(BUILD, "fonts")                # 部屋の印刷物に使う書体
CACHE = os.path.join(BUILD, "cache")                # 布の計算結果と髪。服・髪型を変えたら該当ファイルを消す
PICTURES = os.path.join(CACHE, "pictures")          # 本の背・ポスター・窓の外の景色
os.makedirs(CACHE, exist_ok=True)
