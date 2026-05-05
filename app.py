from flask import Flask, render_template, jsonify, request
import osmnx as ox
import networkx as nx
import os
import time

app = Flask(__name__)

# GRAPH LOADING
GRAPH_PATH = "davao_drive.graphml"
if os.path.exists(GRAPH_PATH):
    G = ox.load_graphml(GRAPH_PATH)
else:
    G = ox.graph_from_place("Davao City, Philippines", network_type="drive")
    ox.save_graphml(G, GRAPH_PATH)

EVAC_CENTERS = {
    "MAHAYAG_EVAC": (7.2276, 125.6243), "LOS_AMIGOS_EVAC": (7.1391, 125.4778),
    "BUHANGIN_GYM": (7.1094, 125.6157), "MANDUG_GYM": (7.1653, 125.5764),
    "SAN_RAFAEL_GYM": (7.0973, 125.6373), "SIR_PHASE2_GYM": (7.0512, 125.5947),
    "BANKEROHAN_GYM": (7.0700, 125.5990), "WAAN_GYM": (7.1291, 125.5789),
    "UYANGUREN_COURT": (7.0719, 125.6222), "EL_RIO_GYM": (7.1018, 125.6014),
    "MAA_ELEM": (7.0895, 125.5800), "DUMALAG_ELEM": (7.0362, 125.5760),
    "MAGALLANES_ELEM": (7.0639, 125.6074), "BOLTON_ELEM": (7.0633, 125.6079),
    "UM_MATINA_GYM": (7.0657, 125.5953), "LASANG_HALL": (7.2706, 125.6648),
    "BROKENSHIRE_GYM": (7.0736, 125.5958), "DOMINGA_HALL": (7.2385, 125.4832)
}

HAZARDS = {
    "davao_river": {"center": (7.067, 125.603), "radius": 440},
    "matina_flash": {"center": (7.061, 125.594), "radius": 440},
    "ma_a_landslide": {"center": (7.085, 125.585), "radius": 440}
}

@app.route("/route")
def get_route():
    try:
        start_timestamp = time.time()
        lat_param = request.args.get("lat")
        lng_param = request.args.get("lng")
        scenario = request.args.get("scenario", "none")

        if not lat_param or not lng_param:
            return jsonify({"error": "Missing coordinates"}), 400
            
        user_lat, user_lng = float(lat_param), float(lng_param)

        # UPDATED: Convert MultiDiGraph to DiGraph using new API
        G_simple = ox.convert.to_digraph(G, weight='length')


        #NODE FILTERING
        blocked_nodes = set()
        if scenario in HAZARDS:
            h = HAZARDS[scenario]
            sim_radius = 440 
            
            for node, data in G_simple.nodes(data=True):
                # FIXED: Changed great_circle_vec to great_circle
                dist = ox.distance.great_circle(h['center'][0], h['center'][1], data['y'], data['x'])
                if dist <= sim_radius:
                    blocked_nodes.add(node)

        active_graph = nx.subgraph_view(G_simple, filter_node=lambda n: n not in blocked_nodes)

        try:
            # FIXED: Ensure use of ox.distance.nearest_nodes
            start_node = ox.distance.nearest_nodes(active_graph, user_lng, user_lat)
        except:
            return jsonify({"error": "No accessible roads at this start point."}), 404

        best_path_data = None
        min_dist = float('inf')

        #A* SEARCH
        for name, coords in EVAC_CENTERS.items():
            try:
                # FIXED: Updated nearest_nodes call for target coordinates
                target_node = ox.distance.nearest_nodes(active_graph, coords[1], coords[0])
                
                if nx.has_path(active_graph, start_node, target_node):
                    dist = nx.astar_path_length(active_graph, start_node, target_node, weight='length')

                    if dist < min_dist:
                        min_dist = dist
                        path_nodes = nx.astar_path(active_graph, start_node, target_node, weight='length')
                        
                        full_geometry = [[user_lat, user_lng]]
                        for u, v in zip(path_nodes[:-1], path_nodes[1:]):
                            edge_data = active_graph.get_edge_data(u, v)
                            if 'geometry' in edge_data:
                                xs, ys = edge_data['geometry'].xy
                                full_geometry.extend([[y, x] for x, y in zip(xs, ys)])
                            else:
                                full_geometry.append([active_graph.nodes[u]['y'], active_graph.nodes[u]['x']])
                        
                        full_geometry.append([coords[0], coords[1]])

                        best_path_data = {
                            "path": full_geometry,
                            "distance": round(dist / 1000, 2),
                            "target_name": name.replace("_", " ").title(),
                            "execution_time": f"{round(time.time() - start_timestamp, 3)}s"
                        }
            except:
                continue

        if best_path_data:
            return jsonify(best_path_data)
        
        return jsonify({"error": "No safe route exists! All bridges or roads are cut off."}), 404

    except Exception as e:
        print(f"CRITICAL ERROR: {e}")
        return jsonify({"error": str(e)}), 500

@app.route("/")
def index():
    return render_template("index.html")

if __name__ == "__main__":
    app.run(debug=True, port=5000)