#!/bin/sh
# Baut index.html aus den Teilen in src/
cd "$(dirname "$0")/src"
{ cat a_head.html b_body.html
  printf '<script src="https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js" integrity="sha384-RRHfJ6w1mTlKUBMYT/hvnRiOzEB/vyRV3DrQOseb6oYfvaZSfdd0byS4bHps0k2R" crossorigin="anonymous"></script>\n<script>\n'
  cat c_core.js k_audio.js d1_content.js d2_content.js d3_missions.js d4_mnemo.js e1_world.js e2_city.js e3_props.js f_actors.js f2_vehicles.js g_player.js g2_hud.js h1_ui.js h2_mission.js h3_story.js i_ai.js j_main.js
  printf '</script>\n</body>\n</html>\n'; } > ../index.html
