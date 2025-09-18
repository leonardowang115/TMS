function logmsg(msg) {
    common.getLogger("**********basic_rate.js**********").info(msg);
}

//费率失效启用
actions.active_md_base_rate = function($,namespace, request, response) {
    var rows = request.body.selectedRows;

    if (rows.length <= 0) {
        throw '请勾选数据操作';
    }

    var ids_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        ids_list.add(row.id);
    }

    if (rows[0].rate_status=='0') {
        // 启用
        $.queryService.createUpdate("tm_basic_rate").in("id",ids_list).set("rate_status","1").update();
    }else {
        // 失效
        $.queryService.createUpdate("tm_basic_rate").in("id",ids_list).set("rate_status","0").update();
    }
    response.code = 'none';
    response.message = '操作成功'
}
