function logmsg(msg) {
    common.getLogger("**********md_base_data_query_import.js**********").info(msg);
}
//SCP发货通知导入功能
actions.md_base_data_query_import = function ($,ns,request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行

    //1、获取事业部基础数据
    var buDataList = $.queryService.select("md_organization").eq("type","BusinessUnit").findAll();
    var buDataMap = common.hashMap();
    for (var j = 0; j < buDataList.length; j++) {
      buDataMap.put(buDataList[j].code,1);
    }
    logmsg("============rows===========" + rows);
    var insertList = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
      var insertMap = common.hashMap();
      var row = rows[i].header;
      var query_type = row.query_type;
      var sou1 = row.sou1;
      var sou2 = row.sou2;
      var sou3 = row.sou3;
      var des = row.des;
      var is_active = row.is_active;
      var execute_bu = row.execute_bu;
      //2、事业部字段数据有效性校验
      if (!buDataMap.get(execute_bu)) {
        throw '事业部['+ execute_bu +']不存在'
      }
      //3、构造插表数据
      var map = common.hashMap();
      map.put("query_type",query_type);
      map.put("sou1",sou1);
      map.put("sou2",sou2);
      map.put("sou3",sou3);
      map.put("des",des);
      map.put("is_active",is_active);
      map.put("execute_bu",execute_bu);
      insertMap.put("header", map)
      $.queryService.insert("md_base_data_query",insertMap);
    }
}
