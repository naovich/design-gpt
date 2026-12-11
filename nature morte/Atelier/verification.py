import bpy as b
s=b.context.scene
print(s.render.resolution_x,s.render.resolution_y,len(s.objects),'objets',s.cycles.samples,'samples')
print([(a.name,a.packed_file is not None) for a in b.data.images])
print([(n.name,len(n.nodes)) for n in b.data.node_groups])
assert all(i.packed_file for i in b.data.images if i.source=='FILE')
assert len(b.data.actions)==0
for o in s.objects:
 if o.name.startswith('Vase'):
  obj=o.evaluated_get(b.context.evaluated_depsgraph_get())
  print(o.name,obj.dimensions, sum(f.normal.x*f.center.x+f.normal.y*f.center.y for f in obj.data.polygons if f.center.z>0.6 and f.center.z<1.4 and f.center.xy.length>1.0))
