function logmsg(msg) {
  common.getLogger("early_warning.js").info(msg);
}
//etd
tasks.early_etd_warning = function($){
var etd_insertuser_data = $.queryService.functionSelect("shipment_etd_query").group("insert_user", true).findAll()
if(etd_insertuser_data.size()>0){
  for(var i=0;i<etd_insertuser_data.size();i++){
    var insert_user = etd_insertuser_data[i].insert_user
var email_data =  $.queryService.select("basemodel").eq("query_type","user_email").eq("sou1",insert_user).findAll()
var email = email_data[0].des
var etd_data = $.queryService.select("shipment_etd_query").eq("insert_user",insert_user).findAll()
logmsg("=============开始");
$.getSpringBean("AdapterProtocolService").outputEmail("","trina_email_etd",etd_data, email)
   logmsg("=============结束")
//发邮件后执行
for(var j =0 ;j<etd_data.size();j++){
  var shipment_number10 = etd_data[j].attribute1_number10//判断发几次，1天天发，null只发一次
  if(shipment_number10 == null ){
    var shipment_gid = etd_data[j].shipment_gid
    var shipment_warning_datas = $.queryService.select("shipment_warning_model").eq("shipment_gid",shipment_gid).findAll();
    if(shipment_warning_datas.size()>0){
            shipment_warning_datas[0].put("etd","1");
            // logmsg("=========================shipment_etd开始更新:");
              $.queryService.update("shipment_warning_model", shipment_warning_datas[0],"etd")
          }
          else{
            var shipment_map = common.hashMap();
            shipment_map.put("shipment_gid",shipment_gid);
                shipment_map.put("etd","1");
                  $.queryService.insert("shipment_warning_model", shipment_map);
          }
  }
}

  }
}
}
//eta
tasks.early_eta_warning = function($){
var eta_insertuser_data = $.queryService.functionSelect("shipment_eta_query").group("insert_user", true).findAll()
if(eta_insertuser_data.size()>0){
  for(var i=0;i<eta_insertuser_data.size();i++){
    var insert_user = eta_insertuser_data[i].insert_user
var email_data =  $.queryService.select("basemodel").eq("query_type","user_email").eq("sou1",insert_user).findAll()
var email = email_data[0].des
var eta_data = $.queryService.select("shipment_eta_query").eq("insert_user",insert_user).findAll()
logmsg("=============开始");
$.getSpringBean("AdapterProtocolService").outputEmail("","trina_email_eta",eta_data, email)
   logmsg("=============结束")
//发邮件后执行
for(var j =0 ;j<eta_data.size();j++){
  var shipment_number10 = eta_data[j].attribute1_number10//判断发几次，1天天发，null只发一次
  if(shipment_number10 == null ){
    var shipment_gid = eta_data[j].shipment_gid
    var shipment_warning_datas = $.queryService.select("shipment_warning_model").eq("shipment_gid",shipment_gid).findAll();
    if(shipment_warning_datas.size()>0){
            shipment_warning_datas[0].put("eta","1");
            // logmsg("=========================shipment_eta开始更新:");
              $.queryService.update("shipment_warning_model", shipment_warning_datas[0],"eta")
          }
          else{
            var shipment_map = common.hashMap();
            shipment_map.put("shipment_gid",shipment_gid);
                shipment_map.put("eta","1");
                  $.queryService.insert("shipment_warning_model", shipment_map);
          }
  }
}
  }
}
}
//mid
tasks.early_mid_warning = function($){
var mid_insertuser_data = $.queryService.functionSelect("shipment_mid_query").group("insert_user", true).findAll()
if(mid_insertuser_data.size()>0){
  for(var i=0;i<mid_insertuser_data.size();i++){
    var insert_user = mid_insertuser_data[i].insert_user
var email_data =  $.queryService.select("basemodel").eq("query_type","user_email").eq("sou1",insert_user).findAll()
var email = email_data[0].des
var mid_data = $.queryService.select("shipment_mid_query").eq("insert_user",insert_user).findAll()
logmsg("=============开始");
$.getSpringBean("AdapterProtocolService").outputEmail("","trina_email_mid",mid_data, email)
   logmsg("=============结束")
//发邮件后执行
for(var j =0 ;j<mid_data.size();j++){
  var shipment_number10 = mid_data[j].attribute1_number10//判断发几次，1天天发，null只发一次
  if(shipment_number10 == null ){
    var shipment_gid = mid_data[j].shipment_gid
    var shipment_warning_datas = $.queryService.select("shipment_warning_model").eq("shipment_gid",shipment_gid).findAll();
    if(shipment_warning_datas.size()>0){
            shipment_warning_datas[0].put("mid","1");
            // logmsg("=========================shipment_mid开始更新:");
              $.queryService.update("shipment_warning_model", shipment_warning_datas[0],"mid")
          }
          else{
            var shipment_map = common.hashMap();
            shipment_map.put("shipment_gid",shipment_gid);
                shipment_map.put("mid","1");
                  $.queryService.insert("shipment_warning_model", shipment_map);
          }
  }
}
  }
}
}
//pod
tasks.early_pod_warning = function($){
var pod_insertuser_data = $.queryService.functionSelect("shipment_pod_query").group("insert_user", true).findAll()
if(pod_insertuser_data.size()>0){
  for(var i=0;i<pod_insertuser_data.size();i++){
    var insert_user = pod_insertuser_data[i].insert_user
var email_data =  $.queryService.select("basemodel").eq("query_type","user_email").eq("sou1",insert_user).findAll()
var email = email_data[0].des
var pod_data = $.queryService.select("shipment_pod_query").eq("insert_user",insert_user).findAll()
logmsg("=============开始");
$.getSpringBean("AdapterProtocolService").outputEmail("","trina_email_pod",pod_data, email)
   logmsg("=============结束")
//发邮件后执行
for(var j =0 ;j<pod_data.size();j++){
  var shipment_number10 = pod_data[j].attribute1_number10//判断发几次，1天天发，null只发一次
  if(shipment_number10 == null ){
    var shipment_gid = pod_data[j].shipment_gid
    var shipment_warning_datas = $.queryService.select("shipment_warning_model").eq("shipment_gid",shipment_gid).findAll();
    if(shipment_warning_datas.size()>0){
            shipment_warning_datas[0].put("pod","1");
            // logmsg("=========================shipment_pod开始更新:");
              $.queryService.update("shipment_warning_model", shipment_warning_datas[0],"pod")
          }
          else{
            var shipment_map = common.hashMap();
            shipment_map.put("shipment_gid",shipment_gid);
                shipment_map.put("pod","1");
                  $.queryService.insert("shipment_warning_model", shipment_map);
          }
  }
}
  }
}
}
