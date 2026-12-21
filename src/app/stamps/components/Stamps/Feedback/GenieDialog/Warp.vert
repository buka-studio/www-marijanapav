#version 300 es

out vec2 vQuadUV;

void main(){
    vec2 corner=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;
    vQuadUV=corner*.5+.5;
    gl_Position=vec4(corner,0.,1.);
}
