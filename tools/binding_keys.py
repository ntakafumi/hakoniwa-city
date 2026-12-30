"""Use non-index keys for r180 WebGLBindingStates in the playable builds.

Program ids increase across towns. Dense JS elements indexed by these ids
reserve empty slots on every geometry. Keep the public numeric id and make
one string per program, shared by lookup, insertion and deletion.
"""
from hashlib import sha256

def renderer_bytes(play):
    data=(play/'three/build/three.module.js').read_bytes()
    assign=b'this.id = programIdCount ++;'
    keyed=assign+b"\n\tthis.hakoniwaBindingKey = 'p' + this.id;"
    ref=b'programMap[ program.id ]'
    key=b'programMap[ program.hakoniwaBindingKey ]'
    # r180 uploads directional shadow matrices on every refresh. Cache
    # complete, small arrays per uniform location. Never retain flatten's
    # shared scratch array. Partial/large writes invalidate the cache.
    upload=b'gl.uniformMatrix4fv( this.addr, false, data );'
    cached=b'''const cache = this.cache;
    const full = this.size <= 4 && data.length === this.size * 16 && data instanceof Float32Array;
    if ( full && cache.length === data.length ) {
        let i = 0;
        while ( i < data.length && Object.is( cache[ i ], data[ i ] ) ) ++ i;
        if ( i === data.length ) return;
    }
    gl.uniformMatrix4fv( this.addr, false, data );
    if ( full ) copyArray( cache, data );
    else cache.length = 0;'''
    data=data.replace(cached,upload)
    # Keep the environment map on the same texture unit across static materials.
    # Reorder once per compiled uniform list, after skin/morph allocations.
    # This is a private filtered array. Never change the program's own seq.
    create=b'materialProperties.uniformsList = WebGLUniforms.seqWithValue( progUniforms.seq, materialProperties.uniforms );'
    stable=create+b'''
                const list = materialProperties.uniformsList;
                const envIndex = list.findIndex( u => u.id === 'envMap' );
                if ( envIndex > 0 ) list.unshift( list.splice( envIndex, 1 )[0] );'''
    data=data.replace(stable,create)
    # Accept an original asset or the output of a previous build.
    src=data.replace(keyed,assign).replace(key,ref)
    if sha256(src).hexdigest()!='c8211c69345d2e9949dc7a8ac969380497aa0600a5a8ac6a459c8cd02dd9cb8a':
        raise ValueError('Review WebGLBindingStates before upgrading Three.js')
    if src.count(assign)!=1 or src.count(ref)!=5:
        raise ValueError('Unexpected binding key sites')
    if src.count(upload)!=1:raise ValueError('Unexpected matrix upload site')
    if src.count(create)!=1:raise ValueError('Unexpected uniform list creation site')
    return src.replace(create,stable).replace(assign,keyed).replace(ref,key).replace(upload,cached)
