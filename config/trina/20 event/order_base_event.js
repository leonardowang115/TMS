function logmsg(msg) {
    common.getLogger("**********order_base_event.js**********").info(msg);
}

//基础订单更新之前
eventHandlers.order_base_update_before = function ($, event) {
    //要更新的对象
    var data = event.data.data;
    logmsg("====要更新的对象为"+common.toJson(data))
    //库里的对象
    var orig=$.queryService.select("order_base_query").eq("order_base_gid",data.order_base_gid).find()
    //表示该订单已订阅
    if (orig.whether_subscribed=='1'){
        if (orig.bl_no!= data.bl_no || orig.inspection_number!= data.inspection_number){
            //提单号或者船公司修改都重新发起订阅
            var list=common.arrayList()
            data.portofl__location_xid=orig.portofl__location_xid
            data.portofd__location_xid=orig.portofd__location_xid
            list.add(data)
            logmsg("重新发起订阅的对象为"+common.toJson(list))
            try {
                common.elaneOceanSubscribeCommon($, list)
            } catch (e) {
                logmsg("====抛出异常为"+e)
            }
        }
    }

}
//基础订单更新之前
eventHandlers.order_base_query_update_before = function ($, event) {
    //要更新的对象
    var data = event.data.data;
    var box_volume_lines=data.box_volume_line.rows
    var total_ctr=0
    logmsg("====更新的箱型箱量数量为2"+box_volume_lines.size())
    logmsg("====更新的箱型箱量为"+common.toJson(box_volume_lines))
    box_volume_lines.forEach(function (box) {
        if (box._TX_CODE!='D'){
            total_ctr+=parseInt(box.container_quantity)
        }
    })
    logmsg("====得到的结果为"+total_ctr)
    data.header.ctr=total_ctr
    $.queryService.createUpdate("order_base").eq("order_base_gid",data.header.order_base_gid).set("ctr", total_ctr).update()

}