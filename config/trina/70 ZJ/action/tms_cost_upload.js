function logmsg(msg){
    common.getLogger("********tms_cost_upload.js********").info(msg)
}
actions.tms_cost_upload = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    var file=aux.cost_file
    var shipment_gid_list=common.arrayList()
    var id_list=common.arrayList()
    rows.forEach(function (row) {
        shipment_gid_list.add(row.shipment_gid)
        id_list.add(row.id)
    })

    logmsg("=======运单号"+shipment_gid_list)
    $.queryService.createUpdate("tms_settlement_cost").in("shipment_gid", shipment_gid_list).in("id", id_list)
        .set("cost_file", file)
        .set("cost_upload_time", common.now())
        .update()
    response.message = '上传成功'
}
actions.tms_cost_download = function($, namespace, request, response){
    var rows=request.body.selectedRows
    var shipment_gid_str=""
    rows.forEach(function (row){
        shipment_gid_str+=row.shipment_gid+"|"
    })
    shipment_gid_str=shipment_gid_str.substring(0, shipment_gid_str.length-1)
    logmsg("===运单号列表为"+shipment_gid_str)
    var total=shipment_gid_str.split("|").length
    for (var i = 0; i < total-1; i++) {
        shipment_gid_str=shipment_gid_str.replace("|", "$")
    }
    var url = "/handler/tms_cost_download?"+shipment_gid_str;
    response.code = "open";
    response.data = {
        url: url
    }
}