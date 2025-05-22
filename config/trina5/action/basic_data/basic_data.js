function logmsg(msg) {
    common.getLogger("**********basic_data.js**********").info(msg);
}

// 基础数据失效启用
actions.active_md_base_data = function($,namespace, request, response) {
    var rows = request.body.selectedRows;

    if (rows.length <= 0) {
        throw '请勾选数据操作';
    }

    var ids_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        ids_list.add(row.id);
    }

    if (!common.isNullOrEmpty(rows[0].is_active)) {
        // 启用
        $.queryService.createUpdate("md_base_data").in("id",ids_list).set("is_active",null).update();
    }else {
        // 失效
        $.queryService.createUpdate("md_base_data").in("id",ids_list).set("is_active","失效").update();
    }
    response.code = 'none';
    response.message = '操作成功'
}

// 车辆拉入黑名单
actions.tm_join_black = function($,namespace, request, response) {
    var rows = request.body.selectedRows;

    if (rows.length <= 0) {
        throw '请勾选数据操作';
    }

    var ids_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        ids_list.add(rows[i].id);
    }
    $.queryService.createUpdate("md_facility").in("id",ids_list).set("is_black","1").update();
    response.code = 'none';
    response.message = '操作成功'
}

//司机拉入黑名单
actions.tm_join_black_driver = function($,namespace, request, response) {
    var rows = request.body.selectedRows;

    if (rows.length <= 0) {
        throw '请勾选数据操作';
    }

    var ids_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        ids_list.add(rows[i].id);
    }
    $.queryService.createUpdate("md_player").in("id",ids_list).set("is_black","1").update();
    response.code = 'none';
    response.message = '操作成功'
}
