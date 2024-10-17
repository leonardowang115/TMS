function logmsg(msg){
  common.getLogger("********basemodel.js********").info(msg)
}

eventHandlers.basemodelcModelInsertBefore = function ($, event) {
  var data = event.data.data;
  logmsg("=====basemodelcModelInsertBefore===data==========" + data);
  var query_type = data.query_type;
  var sou1 = data.sou1;
  var sou2 = data.sou2;
  var sou3 = data.sou3;
  var des = data.des;
  var select = $.queryService.select("basemodel");
  if (common.isNullOrEmpty(query_type)){
    select.isNull("query_type")
  }else {
    select.eq("query_type",query_type)
  }
  if (common.isNullOrEmpty(sou1)){
    select.isNull("sou1")
  }else {
    select.eq("sou1",sou1)
  }
  if (common.isNullOrEmpty(sou2)){
    select.isNull("sou2")
  }else {
    select.eq("sou2",sou2)
  }
  if (common.isNullOrEmpty(sou3)){
    select.isNull("sou3")
  }else {
    select.eq("sou3",sou3)
  }
  if (common.isNullOrEmpty(des)){
    select.isNull("des")
  }else {
    select.eq("des",des)
  }
  var list_check =select.findAll();
  //var list_check = $.queryService.select("basemodel").eq("query_type",query_type).eq("sou1",sou1).eq("sou2",sou2).eq("sou3",sou3).eq("des",des).findAll();
  logmsg("========list_check==========" + list_check);
  if (list_check.size() > 0) {
    throw '系统中已存在数据：对应类型=['+ query_type +'],源字段A=['+ sou1 +'],源字段B=['+ sou2 +'],源字段C=['+ sou3 +'],目标字段=['+ des +']'
  }

  // 2022-06-09 gaoyang 新增海南月度额度校验，不能有重复
  if (query_type == 'HAINAN_INVOICING_QUOTA') {
    if (_isNullOrEmpty(sou1)) {
      throw '海南月度额度信息需要维护海南天合结算账套'
    }
    var hainan_check = $.queryService.select("basemodel").eq("query_type",query_type).eq("sou1",sou1).findAll();
    if (hainan_check.size() > 0) {
      throw '不能重复新增海南月度额度信息'
    }else {
      //校验额度是否为正数
      if (!/^[+]{0,1}[1-9]\d*$|^[+]{0,1}(0\.\d*[1-9])$|^[+]{0,1}([1-9]\d*\.\d*[1-9])$/.test(des)) {
        throw '海南月度额度必须为正数'
      }else {
          // 插入或更新-月度额度记录表[TRI_HAINAN_INVOICING_QUOTA]
          // 暂不处理
      }
    }
  }else if (query_type == 'HAINAN_AC_SET') {
    // 2023-05-16 gaoyang 新增海南天合结算账套校验
    // 校验sou1(优先级)不能为空且为正整数
    if (_isNullOrEmpty(sou1)) {
      throw '新增海南天合结算账套的优先级不能为空'
    }else if (!/^[+]{0,1}(\d+)$/.test(sou1)) {
      throw '新增海南天合结算账套的优先级必须为正整数'
    }
    if (_isNullOrEmpty(sou2)) {
      throw '新增海南天合结算账套的ERPID不能为空'
    }
    if (_isNullOrEmpty(sou3)) {
      throw '新增海南天合结算账套的预算号不能为空'
    }
    // 校验目标字段(账套)是否重复
    var hainan_check = $.queryService.select("basemodel").eq("query_type",query_type).eq("des",des).findAll();
    if (hainan_check.length > 0) {
      throw '不能重复新增海南天合结算账套'
    }
    var hainan_check = $.queryService.select("basemodel").eq("query_type",query_type).eq("sou1",sou1).findAll();
    if (hainan_check.length > 0) {
      throw '海南天合结算账套优先级不能重复'
    }
  }
}

eventHandlers.basemodelcModelUpdateBefore = function ($, event) {
  var data = event.data.data;
  logmsg("=====basemodelcModelUpdateBefore===data==========" + data);
  var query_type = data.query_type;
  var sou1 = data.sou1;
  var sou2 = data.sou2;
  var sou3 = data.sou3;
  var des = data.des;
  var select = $.queryService.select("basemodel");
  if (common.isNullOrEmpty(query_type)){
    select.isNull("query_type")
  }else {
    select.eq("query_type",query_type)
  }
  if (common.isNullOrEmpty(sou1)){
    select.isNull("sou1")
  }else {
    select.eq("sou1",sou1)
  }
  if (common.isNullOrEmpty(sou2)){
    select.isNull("sou2")
  }else {
    select.eq("sou2",sou2)
  }
  if (common.isNullOrEmpty(sou3)){
    select.isNull("sou3")
  }else {
    select.eq("sou3",sou3)
  }
  if (common.isNullOrEmpty(des)){
    select.isNull("des")
  }else {
    select.eq("des",des)
  }
  var list_check =select.ne("id",data.id).findAll();
  //var list_check = $.queryService.select("basemodel").eq("query_type",query_type).eq("sou1",sou1).eq("sou2",sou2).eq("sou3",sou3).eq("des",des).findAll();
  if (list_check.size() > 0) {
    throw '系统中已存在该数据,不能修改'
  }

  if (query_type == 'HAINAN_INVOICING_QUOTA') {
    //更新海南月度额度时，需校验是否为正数
    if (!/^[+]{0,1}[1-9]\d*$|^[+]{0,1}(0\.\d*[1-9])$|^[+]{0,1}([1-9]\d*\.\d*[1-9])$/.test(des)) {
      throw '海南月度额度必须为正数'
    }else {
      if (_isNullOrEmpty(sou1)) {
        throw '海南月度额度信息需要维护海南天合结算账套'
      }
      var hainan_check = $.queryService.select("basemodel").eq("query_type",query_type).eq("sou1",sou1).ne("id",data.id).findAll();
      if (hainan_check.size() > 0) {
        throw '不能重复新增海南月度额度信息'
      }
      //更新当月之后，已用额度为0的月度开票情况的额度
      var now_date = new Date();  //日期
      var select_date = now_date.getFullYear() + '-' + common.getMonthToMon(now_date.getMonth());
      var update_sql = "update TRI_HAINAN_INVOICING_QUOTA set invoicing_quota = "+ des +" where used_quota = 0 and year_month >= '"+ select_date +"' and attribute1 = '"+ sou1 +"'";
      logmsg("=====update_sql=====" + update_sql);
      $.queryService.jdbcTemplate.update(update_sql);
    }
  }else if (query_type == 'HAINAN_AC_SET') {
    // 2023-05-16 gaoyang 新增海南天合结算账套校验
    // 校验sou1(优先级)不能为空且为正整数
    if (_isNullOrEmpty(sou1)) {
      throw '新增海南天合结算账套的优先级不能为空'
    }else if (!/^[+]{0,1}(\d+)$/.test(sou1)) {
      throw '新增海南天合结算账套的优先级必须为正整数'
    }
    if (_isNullOrEmpty(sou2)) {
      throw '新增海南天合结算账套的ERPID不能为空'
    }
    if (_isNullOrEmpty(sou3)) {
      throw '新增海南天合结算账套的预算号不能为空'
    }
    // 校验目标字段(账套)是否重复
    var hainan_check = $.queryService.select("basemodel").eq("query_type",query_type).eq("des",des).ne("id",data.id).findAll();
    if (hainan_check.length > 0) {
      throw '不能重复新增海南天合结算账套'
    }
    var hainan_check = $.queryService.select("basemodel").eq("query_type",query_type).eq("sou1",sou1).ne("id",data.id).findAll();
    if (hainan_check.length > 0) {
      throw '海南天合结算账套优先级不能重复'
    }
  }
}

//海南月度开票记录更新前事件
eventHandlers.hainanQuotaUpdateBefore = function ($, event) {
  var data = event.data.data;
  logmsg("=====hainanQuotaUpdateBefore===data==========" + data);
  var invoicing_quota = data.invoicing_quota;
  //校验额度是否为正数
  if (!/^[+]{0,1}[1-9]\d*$|^[+]{0,1}(0\.\d*[1-9])$|^[+]{0,1}([1-9]\d*\.\d*[1-9])$/.test(invoicing_quota)) {
    throw '海南月度额度必须为正数'
  }
}
//基础数据query导入之前
eventHandlers.insert_basequery_before = function ($, event) {
  var data = event.data.data;

}
//基础数据query更新之前
eventHandlers.update_basequery_before = function ($, event) {
  var data = event.data.data;
  var lines=data.line.rows //明细信息
  data=data.header
  var query_type = data.query_type;
  var sou1 = data.sou1;
  var sou2 = data.sou2;
  var sou3 = data.sou3;
  var des = data.des;
  var select = $.queryService.select("basemodel");
  if (common.isNullOrEmpty(query_type)){
    select.isNull("query_type")
  }else {
    select.eq("query_type",query_type)
  }if (common.isNullOrEmpty(sou1)){
    select.isNull("sou1")
  }else {
    select.eq("sou1",sou1)
  }if (common.isNullOrEmpty(sou2)){
    select.isNull("sou2")
  }else {
    select.eq("sou2",sou2)
  }if (common.isNullOrEmpty(sou3)){
    select.isNull("sou3")
  }else {
    select.eq("sou3",sou3)
  }if (common.isNullOrEmpty(des)){
    select.isNull("des")
  }else {
    select.eq("des",des)
  }
  var list_check =select.ne("id",data.id).findAll();
  if (list_check.size() > 0) {
    throw '系统中已存在该数据,不能修改'
  }
  var set = new java.util.HashSet()
  var count=0;
  lines.forEach(function (line) {
      set.add(line.gl_user_xid)
      if (common.isNullOrEmpty(line.gl_user_xid)){
        throw '关联账号不能为空,请检查'
      }
      count++
  })
  if (count!=set.size()){
    throw '存在重复明细,请检查'
  }


}

// 销售区域失效启用
actions.active_basemodel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;

  if (rows.length <= 0) {
    throw '请勾选数据操作';
  }

  var ids_list = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    ids_list.add(row.id);
    if (row.query_type != 'SALE_ZONE' && row.query_type != 'SETTLEMENT_TO_HAINAN') {
      throw '请勾选[销售区域]或[海南天合销售区域]的基础数据'
    }
  }

  if (!_isNullOrEmpty(rows[0].is_active)) {
    // 启用
    $.queryService.createUpdate("basemodel").in("id",ids_list).set("is_active",null).update();
  }else {
    // 失效
    $.queryService.createUpdate("basemodel").in("id",ids_list).set("is_active","失效").update();
  }
}
