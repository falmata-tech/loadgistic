// Resolve only local server components. The test harness supplies client
// components as string tags, so their effects never run in a server test.
export async function settleServerTree(value){
 const tree=await value;
 if(Array.isArray(tree))return Promise.all(tree.map(settleServerTree));
 if(typeof tree?.type==='function')return settleServerTree(tree.type(tree.props));
 if(!tree?.props?.children)return tree;
 return {...tree,props:{...tree.props,children:await settleServerTree(tree.props.children)}};
}
